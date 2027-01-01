require 'rails_helper'
# Loaded only with SENTRY_DSN, see config/application.rb.
require 'sentry-ruby'

describe SentryScrubber do
  let(:error) { Sentry::ErrorEvent.new(configuration: Sentry.configuration) }
  let(:transaction) do
    transaction = Sentry.start_transaction(name: 'request')
    transaction.set_data(:params, 'SECRET')
    transaction.with_child_span(op: 'view.process_action.action_controller') { |span| span.set_data(:params, { code: 'SECRET' }) }
    Sentry.get_current_client.event_from_transaction(transaction)
  end

  before do
    Sentry.init do |config|
      config.dsn = 'https://public@sentry.example.com/1'
      config.send_default_pii = true
      config.traces_sample_rate = 1.0
      config.send_client_reports = false
    end
  end

  after { Sentry.close }

  def add_request(event, path, **)
    event.rack_env = Rack::MockRequest.env_for("https://app.example.com#{path}", 'HTTP_USER_AGENT' => 'agent', **)
    event.breadcrumbs = Sentry::BreadcrumbBuffer.new.tap { |crumbs| crumbs.record(Sentry::Breadcrumb.new(data: { code: 'SECRET' })) }
  end

  it 'takes out the headers that hold keys, however their names are written' do
    add_request(error, '/')
    error.request.headers.merge!('X-Mcp-Token' => 'a', 'x-mcp-token' => 'b', 'Authorization' => 'c', 'AUTHORIZATION' => 'd')

    expect(described_class.scrub(error)).to be(error)
    expect(error.request.headers).to include('User-Agent' => 'agent')
    expect(error.request.headers.values).not_to include('a', 'b', 'c', 'd')
  end

  it 'takes out a personal API token, as it arrives and in every other spelling' do
    add_request(error, '/api/v1/profile', 'HTTP_API_ACCESS_TOKEN' => 'SECRET')
    expect(error.request.headers.values).to include('SECRET')
    %w[api_access_token API_ACCESS_TOKEN Api-Access-Token api-access-token Api_Access-Token HTTP_API_ACCESS_TOKEN].each do |name|
      error.request.headers[name] = 'SECRET'
    end

    expect(described_class.scrub(error).request.headers.values).not_to include('SECRET')
  end

  it 'passes on an event without a request, such as one from a job' do
    expect(described_class.scrub(error)).to be(error)
  end

  {
    'a form' => { method: 'POST', params: { code: 'SECRET' } },
    'JSON' => { :method => 'POST', :input => '{"code":"SECRET"}', 'CONTENT_TYPE' => 'application/json' },
    'the address of the page before' => { 'HTTP_REFERER' => 'https://app.example.com/app/oauth/authorize?code=SECRET' }
  }.each do |place, options|
    it "drops what an OAuth request sent in #{place}" do
      [error, transaction].each do |event|
        add_request(event, '/oauth/token', **options)
        expect(event.request.to_hash.to_s).to include('SECRET')

        report = described_class.scrub(event).to_hash.to_s
        expect(report).to include('https://app.example.com/oauth/token', 'agent')
        expect(report).not_to include('SECRET')
      end
    end
  end

  it 'drops the query string of every OAuth address' do
    %w[/oauth/authorize /oauth/authorize/details /app/oauth/authorize].each do |path|
      event = Sentry::ErrorEvent.new(configuration: Sentry.configuration)
      add_request(event, "#{path}?code=SECRET")

      expect(described_class.scrub(event).to_hash.to_s).not_to include('SECRET')
    end
  end

  it 'keeps the details of other requests' do
    add_request(transaction, '/auth/sign_in?from=query', :method => 'POST', :params => { name: 'Ada' }, 'HTTP_REFERER' => 'https://app.example.com/app')
    before = transaction.to_hash.deep_dup

    expect(described_class.scrub(transaction).to_hash).to eq(before)
    expect(before[:request]).to include(data: { 'name' => 'Ada' }, query_string: 'from=query')
    expect(before[:spans].first[:data]).to eq(params: { code: 'SECRET' })
  end
end
