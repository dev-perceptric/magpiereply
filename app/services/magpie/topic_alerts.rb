# A chat turned out to be about a topic: posts to Slack and runs the automations that wait for it, once per chat.
class Magpie::TopicAlerts
  PREVIEW_LENGTH = 200

  def initialize(topic, conversation)
    @topic = topic
    @conversation = conversation
  end

  def match
    return unless @topic.matches.create_or_find_by!(conversation: @conversation).previously_new_record?

    Magpie::TopicSlackJob.perform_later(@topic, @conversation) if @topic.slack_channel_id.present?
    @topic.automation_rules.active.where(event_name: 'monitor_matched').order(:id).each do |rule|
      rule.fire(@conversation) if AutomationRules::ConditionsFilterService.new(rule, @conversation).perform
    end
  end

  def post_to_slack
    hook = Integrations::Hook.find_by(account_id: @conversation.account_id, app_id: 'slack')
    return if hook.nil?

    Slack::Web::Client.new(token: hook.access_token).chat_postMessage(channel: @topic.slack_channel_id, text: slack_text, unfurl_links: false)
  end

  private

  def slack_text
    said = @conversation.messages.incoming.reorder(id: :desc).pick(:content).to_s.truncate(PREVIEW_LENGTH)
    link = "#{ENV.fetch('FRONTEND_URL', nil)}#{Magpie::ChatText.link(@conversation)}"
    I18n.t('magpie.topics.slack_alert', topic: slack_escape(@topic.name), title: slack_escape(Magpie::ChatText.title(@conversation)),
                                        link: link, said: slack_escape(said).tr("\n", ' '))
  end

  # Slack reads these as mentions and links.
  def slack_escape(text)
    text.gsub('&', '&amp;').gsub('<', '&lt;').gsub('>', '&gt;')
  end
end
