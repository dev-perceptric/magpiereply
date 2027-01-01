# Takes keys, tokens and codes out of what we send to Sentry. With send_default_pii it reports every header,
# query string and body, also for requests that never reach a controller.
class SentryScrubber
  SECRET_HEADERS = %w[authorization x-mcp-token api-access-token http-api-access-token].freeze
  # In the address of every OAuth endpoint and of the consent page.
  OAUTH_PATH = '/oauth/'.freeze

  class << self
    def scrub(event)
      return event if event.request.nil?

      drop_headers(event, SECRET_HEADERS)
      drop_details(event) if event.request.url.to_s.include?(OAUTH_PATH)
      event
    end

    private

    def drop_headers(event, names)
      event.request.headers.reject! { |name, _value| names.include?(name.downcase.tr('_', '-')) }
    end

    # Everything that can repeat what an OAuth request sent, so there's no list of secret fields to keep up to date.
    def drop_details(event)
      event.request.data = nil
      event.request.query_string = nil
      drop_headers(event, %w[referer])
      event.breadcrumbs = nil
      event.contexts[:trace]&.delete(:data)
      # Only transactions have spans. Rails' controller span holds the params.
      event.spans.each { |span| span.delete(:data) } if event.respond_to?(:spans)
    end
  end
end
