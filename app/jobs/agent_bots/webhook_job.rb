class AgentBots::WebhookJob < WebhookJob
  queue_as :high
  # Long enough for the bot's service to restart during a deploy. A bot may get the same event twice.
  RETRY_WAITS = [5.seconds, 15.seconds, 30.seconds, 1.minute].freeze

  retry_on Webhooks::Trigger::RetryableError, wait: ->(executions) { RETRY_WAITS[executions - 1] }, attempts: RETRY_WAITS.size + 1 do |job, error|
    url, payload, webhook_type = job.arguments
    kwargs = job.arguments.last.is_a?(Hash) ? job.arguments.last : {}
    Webhooks::Trigger.new(url, payload, webhook_type || :agent_bot_webhook, secret: kwargs[:secret],
                                                                            delivery_id: kwargs[:delivery_id]).handle_failure(error)
  end

  def perform(url, payload, webhook_type = :agent_bot_webhook, secret: nil, delivery_id: nil)
    super(url, payload, webhook_type, secret: secret, delivery_id: delivery_id)
  rescue Webhooks::Trigger::RetryableError => e
    Rails.logger.warn("[AgentBots::WebhookJob] attempt #{executions} failed #{e.class.name} payload=#{payload.to_json}")
    raise
  end
end
