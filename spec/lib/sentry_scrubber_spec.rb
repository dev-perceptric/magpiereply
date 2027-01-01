require 'rails_helper'
# Loaded only with SENTRY_DSN, see config/application.rb.
require 'sentry-ruby'

describe SentryScrubber do
  let(:event) { Sentry::ErrorEvent.new(configuration: Sentry::Configuration.new) }

  it 'takes out the headers that hold keys, however their names are written' do
    event.rack_env = Rack::MockRequest.env_for('/', 'HTTP_USER_AGENT' => 'agent')
    event.request.headers.merge!('X-Mcp-Token' => 'a', 'x-mcp-token' => 'b', 'Authorization' => 'c', 'AUTHORIZATION' => 'd')

    expect(described_class.scrub(event)).to be(event)
    expect(event.request.headers).to include('User-Agent' => 'agent')
    expect(event.request.headers.values).not_to include('a', 'b', 'c', 'd')
  end

  it 'passes on an event without a request, such as one from a job' do
    expect(described_class.scrub(event)).to be(event)
  end
end
