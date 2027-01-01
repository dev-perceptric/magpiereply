# Answers one question in Ask Magpie. The agent service runs one model call at a time; the tools that touch chats run
# here, as the person who asked, so Magpie finds only what they may see. A change Magpie proposes ends the answer with
# a card, and only the person's click carries it out.
class Magpie::StaffAnswer
  # The last of these may only answer.
  MAX_STEPS = 8
  THREAD_MESSAGES = 30
  OWN_TOOLS = %w[find_chats read_chat propose_change].freeze

  def initialize(question)
    @question = question
    @thread = question.thread
    @account = question.account
    @user = @thread.user
    @tools = Magpie::StaffTools.new(account: @account, user: @user, conversation: conversation)
    @client = Magpie::StaffClient.new
    @steps = []
  end

  def perform
    # The job can run again after a restart, so an answered or stopped question is left alone.
    return unless waiting?

    Magpie::AiAgent.new(account: @account, user: @user).ensure_connected
    take_steps
  rescue Magpie::AgentClient::Rejected => e
    say(e.message)
  rescue Magpie::AgentClient::Error
    say(I18n.t('magpie.staff.failed'), status: 'failed')
  rescue StandardError => e
    # Trying again would start the question over and pay for it twice, so the person decides.
    ChatwootExceptionTracker.new(e, account: @account).capture_exception
    say(I18n.t('magpie.staff.failed'), status: 'failed')
  end

  private

  def take_steps
    MAX_STEPS.times do |index|
      break unless waiting?

      take_step(last: index == MAX_STEPS - 1)
    end
  end

  def take_step(last:)
    step = @client.step(@account.id, usage_id: @usage_id, step: request(last: last))
    @usage_id = step['usage_id']
    return finish(step) if step['answer']

    step['done'].each { |result| show_step(result['name']) }
    results = step['done'] + step['calls'].map { |call| run(call) }
    @steps << { assistant: step['assistant'], results: results }
  end

  # An answer or a card closes the question, and so does Stop.
  def waiting?
    @thread.open_question&.id == @question.id
  end

  # A question belongs to the chat that was open, as long as the person can still see it.
  def conversation
    number = @question.chats.first
    number && Magpie::StaffTools.visible_to(@user, @account).find_by(display_id: number)
  end

  def request(last:)
    {
      person: @user.name, today: Time.current.in_time_zone(@account.reporting_timezone.presence || 'UTC').strftime('%A %-d %B %Y, %H:%M'),
      thread: thread_text, chat: open_chat, steps: @steps, last: last
    }
  end

  def open_chat
    return if @tools.conversation.nil?

    contact = @tools.conversation.contact
    @open_chat ||= {
      text: Magpie::ChatText.new(@tools.conversation).full,
      customer: { id: contact.id.to_s, name: contact.name.presence || 'Customer', email: contact.email }
    }
  end

  def thread_text
    lines = @thread.messages.where(id: ..@question.id).where.not(message_type: :assistant_thinking).last(THREAD_MESSAGES)
    lines.reject { |line| line.message['status'] == 'failed' }.map do |line|
      { role: line.user? ? 'staff' : 'magpie', content: line.assistant_approval? ? Magpie::StaffChange.new(line).in_words : line.content }
    end
  end

  def run(call)
    show_step(call['name'])
    output = @tools.call(call['name'], call['input'])
    save(:assistant_approval, output[:card]) if output[:card]
    { id: call['id'], name: call['name'], output: output }
  end

  def show_step(name)
    label = OWN_TOOLS.include?(name) || name == 'search_help_content' ? name : 'app'
    save(:assistant_thinking, { content: I18n.t("magpie.staff.steps.#{label}"), status: 'done', function_name: name })
  end

  def finish(step)
    say(step['answer'].presence || I18n.t('magpie.staff.failed'), reply_suggestion: step['is_reply'], sources: step['sources'])
  end

  def say(text, **details)
    save(:assistant, { content: text, chats: @tools.read, **details })
  end

  # Stop can land while Claude is still writing, so the question is checked again under its lock.
  def save(type, message)
    @question.with_lock do
      @thread.messages.create!(message_type: type, message: message) unless @question.stopped?
    end
  end
end
