# The "Magpie checks" condition in automations: a line such as "the customer wants to cancel" that Magpie says yes or no to.
class Magpie::AutomationChecks
  # The stored name is from upstream, so exported rules keep working.
  ATTRIBUTE_KEY = 'captain_condition'.freeze
  OPERATORS = %w[detects does_not_detect].freeze
  MAX_DESCRIPTION_LENGTH = 500

  def initialize(rule)
    @conditions = rule.conditions.each_with_index.select { |condition, _| condition['attribute_key'] == ATTRIBUTE_KEY }
  end

  def indexes
    @conditions.map(&:last)
  end

  # A rule about a message only looks at what's new. The rest of the chat is background.
  def questions(newest_only:)
    @conditions.map { |condition, _| { text: condition['values'].first, newest_only: newest_only } }
  end

  # yes holds one answer for each question, in the same order. Keyed by the condition's place in the rule.
  def met(answers)
    @conditions.zip(answers).to_h { |(condition, index), yes| [index, condition['filter_operator'] == 'detects' ? yes : !yes] }
  end

  # Asks right away, for rules that can't wait. A condition Magpie can't check isn't met, so the rest of the rule decides.
  def ask(conversation, message: nil)
    return unmet if message&.private?

    account = conversation.account
    chat = Magpie::ChatText.new(conversation).for_sorting(new_since: message&.created_at)
    return unmet unless chat && Magpie::AgentClient.available_to?(account)

    asked = questions(newest_only: message.present?)
    sorted = Magpie::ChatHelpersClient.new.sort(account.id, chats: [chat], questions: asked).first
    met(asked.each_index.map { |index| sorted['yes'].include?(index) })
  rescue Magpie::AgentClient::Error => e
    Rails.logger.info("Magpie couldn't check an automation: #{e.message}")
    unmet
  end

  private

  def unmet
    indexes.index_with(false)
  end
end
