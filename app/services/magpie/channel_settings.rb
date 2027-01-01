# What the app itself needs to know about Magpie on one channel. The agent service owns these settings; the copy on the
# channel's bot link saves asking it on every message.
class Magpie::ChannelSettings
  COPIED = %w[mode hours hold_templates ai_label].freeze

  # rules is the channel's row as the agent service answered it.
  def self.copy(agent_bot_inbox, rules)
    agent_bot_inbox.update!(settings: rules.slice(*COPIED))
  end

  def initialize(inbox)
    @inbox = inbox
  end

  # Whether Magpie answers new messages here itself right now.
  def answers_now?
    settings['mode'] == 'auto' && in_hours?
  end

  # Whether the greeting, the "we're away" message and the email form wait, because Magpie answers this chat itself.
  def holds_templates?
    settings['hold_templates'] == true && answers_now?
  end

  def ai_label?
    settings['ai_label'] == true
  end

  private

  def settings
    @settings ||= magpie_link&.settings || {}
  end

  def magpie_link
    link = @inbox.agent_bot_inbox
    link if link&.active? && link.agent_bot.name == Magpie::AiAgent::BOT_NAME
  end

  # Business hours only count on a channel that has them on.
  def in_hours?
    return true if settings['hours'] == 'anytime' || !@inbox.working_hours_enabled?

    settings['hours'] == 'business_hours' ? @inbox.working_now? : @inbox.out_of_office?
  end
end
