# Takes keys out of what we send to Sentry. With send_default_pii it reports every request header,
# also for requests that never reach a controller.
class SentryScrubber
  SECRET_HEADERS = %w[authorization x-mcp-token].freeze

  def self.scrub(event)
    event.request&.headers&.reject! { |name, _value| SECRET_HEADERS.include?(name.downcase) }
    event
  end
end
