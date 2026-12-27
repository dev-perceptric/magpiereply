# Reads a chat that has gone still, once, for everything the team set up: labels and priority on a new chat, topics, and
# automations with a "Magpie checks" condition. One call answers all of it.
class Magpie::ChatCheckup
  NEW_FOR = 1.day
  # A busy stretch can hold more. The newest decide.
  MAX_NEW_MESSAGES = 10

  WaitingRule = Struct.new(:rule, :checks, :conditions, :message, keyword_init: true)

  # Whether a new message is worth waiting on. Automations ask for themselves, once a rule depends on the answer.
  def self.wanted?(account)
    Magpie::AgentClient.available_to?(account) &&
      (account.magpie_sets_priority || account.labels.exists?(magpie_applies: true) || account.magpie_topics.active.exists?)
  end

  def initialize(conversation)
    @conversation = conversation
    @account = conversation.account
  end

  def perform
    @check = Magpie::ChatCheck.create_or_find_by!(account: @account, conversation: @conversation)
    @read_until = @check.last_message_id
    return if new_messages.empty? || !claim

    begin
      ask
    rescue Magpie::AgentClient::Error
      # The next try, or the next message, picks up from the same place.
      @check.update!(last_message_id: @read_until)
      raise
    end
  end

  def topics
    @topics ||= new_messages.any?(&:incoming?) ? @account.magpie_topics.active.where.not(id: matched_topic_ids).order(:id).to_a : []
  end

  private

  def new_messages
    unread = @read_until ? { id: (@read_until + 1).. } : { created_at: NEW_FOR.ago.. }
    @new_messages ||= written.where(unread).reorder(id: :desc).limit(MAX_NEW_MESSAGES)
                             .reject { |message| message.auto_reply_email? || message.content_attributes['automation_rule_id'] }
  end

  def written
    @conversation.messages.where(message_type: [:incoming, :outgoing], private: false)
  end

  # Two jobs for the same messages would act twice.
  def claim
    @check.with_lock { @check.last_message_id == @read_until && @check.update!(last_message_id: new_messages.first.id) }
  end

  def ask
    chat = Magpie::ChatText.new(@conversation).for_sorting(new_since: new_messages.last.created_at)
    return if chat.nil? || nothing_to_ask?

    sorted = Magpie::ChatHelpersClient.new.sort(@account.id, chats: [chat], labels: labels, priority: priority?, questions: questions).first
    act_on(sorted, questions.each_index.map { |index| sorted['yes'].include?(index) })
  end

  def nothing_to_ask?
    labels.empty? && !priority? && questions.empty?
  end

  def questions
    @questions ||= topics.map { |topic| { text: topic.condition, newest_only: false } } +
                   waiting_rules.flat_map { |waiting| waiting.checks.questions(newest_only: waiting.message.present?) }
  end

  def act_on(sorted, answers)
    sort_chat(sorted)
    topics.zip(answers.shift(topics.size)).each { |topic, yes| Magpie::TopicAlerts.new(topic, @conversation).match if yes }
    waiting_rules.each do |waiting|
      met = waiting.checks.met(answers.shift(waiting.checks.indexes.size))
      waiting.rule.fire(@conversation, message: waiting.message) if waiting.conditions.perform(met)
    end
  end

  def sort_chat(sorted)
    Current.user = @account.agent_bots.find_by(name: Magpie::AiAgent::BOT_NAME)
    @conversation.reload
    @conversation.add_labels(sorted['labels'])
    # A teammate may have set one while Magpie was reading.
    @conversation.toggle_priority(sorted['priority']) if sorted['priority'] && @conversation.priority.nil?
  ensure
    Current.reset
  end

  # Older chats get their first check too, but they aren't new.
  def new_chat?
    @read_until.nil? && @conversation.created_at > NEW_FOR.ago
  end

  def sort_new_chat?
    new_chat? && new_messages.any?(&:incoming?)
  end

  def labels
    @labels ||= sort_new_chat? ? @account.labels.where(magpie_applies: true).where.not(title: @conversation.label_list).to_a : []
  end

  def priority?
    sort_new_chat? && @account.magpie_sets_priority == true && @conversation.priority.nil?
  end

  def matched_topic_ids
    Magpie::TopicMatch.where(conversation: @conversation).select(:topic_id)
  end

  # Rules that would run or not depending on what Magpie says.
  def waiting_rules
    @waiting_rules ||= @account.automation_rules.active.where(event_name: waiting_events).order(:id).filter_map do |rule|
      checks = Magpie::AutomationChecks.new(rule)
      waiting_rule(rule, checks) if checks.indexes.any?
    end
  end

  # With the newest message that set it off.
  def waiting_rule(rule, checks)
    triggers = rule.event_name == 'message_created' ? new_messages : [nil]
    triggers.each do |message|
      conditions = AutomationRules::ConditionsFilterService.new(rule, @conversation, { message: message })
      return WaitingRule.new(rule: rule, checks: checks, conditions: conditions, message: message) if conditions.outcome == :ask
    end
    nil
  end

  def waiting_events
    new_chat? ? %w[message_created conversation_created] : %w[message_created]
  end
end
