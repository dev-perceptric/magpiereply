class Magpie::TopicSlackJob < ApplicationJob
  queue_as :low
  discard_on ActiveJob::DeserializationError
  retry_on Slack::Web::Api::Errors::TooManyRequestsError, wait: 1.minute, attempts: 3
  # The channel was archived, or the app was removed from it. The team picks another one on the topic's page.
  discard_on(Slack::Web::Api::Errors::SlackError) do |job, error|
    Rails.logger.info("Slack refused topic #{job.arguments.first.id}: #{error.message}")
  end

  def perform(topic, conversation)
    Magpie::TopicAlerts.new(topic, conversation).post_to_slack
  end
end
