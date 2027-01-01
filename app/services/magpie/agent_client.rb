# Talks to the Magpie AI agent service (agent/ in this repo) over the servers' private network.
# MAGPIE_AGENT_URL is the agent's internal address and MAGPIE_AGENT_KEY its INTERNAL_API_KEY.
class Magpie::AgentClient
  class Error < StandardError; end

  # The agent refused the request with a reason the person can act on ("That website is already added.").
  # It carries the status to answer with: 422, 409 when someone else saved first, or 429 after too many try-outs.
  class Rejected < Error
    attr_reader :status

    def initialize(message, status = :unprocessable_entity)
      super(message)
      @status = status
    end
  end

  # Statuses where the agent's own sentence reaches the person: someone else saved first, too many try-outs,
  # another service didn't answer it ("Couldn't load your Notion list."), a check that can't run now,
  # a filter or date range the agent refused (400), a decision that isn't theirs to make (403).
  SPOKEN_STATUSES = {
    400 => :bad_request, 403 => :forbidden, 409 => :conflict, 429 => :too_many_requests, 502 => :bad_gateway, 503 => :service_unavailable
  }.freeze

  TIMEOUT_SECONDS = 10
  # Listing or starting an import makes several round trips to the other service, a token refresh included.
  IMPORT_TIMEOUT_SECONDS = 45
  UPLOAD_TIMEOUT_SECONDS = 60

  def self.configured?
    ENV.fetch('MAGPIE_AGENT_URL', '').present? && ENV.fetch('MAGPIE_AGENT_KEY', '').present?
  end

  # Everything Magpie does for staff shares one switch per account (captain_tasks, on by default).
  def self.available_to?(account)
    configured? && account.feature_enabled?('captain_tasks')
  end

  def state(account_id)
    request(:get, "/internal/accounts/#{account_id}")
  end

  def connect(account_id, name:, bot:, plan:)
    request(:post, "/internal/accounts/#{account_id}/connect",
            { name: name, bot_id: bot.id, bot_token: bot.access_token.token, bot_secret: bot.secret, plan: plan })
  end

  # What the account's plan includes (Magpie::Billing.agent_plan).
  def set_plan(account_id, plan)
    request(:put, "/internal/accounts/#{account_id}/plan", plan)
  end

  def update(account_id, mode:, inbox_ids:)
    request(:put, "/internal/accounts/#{account_id}", { mode: mode, inbox_ids: inbox_ids })
  end

  def summary(account_id)
    request(:get, "/internal/accounts/#{account_id}/summary")
  end

  def runs(account_id, before: nil)
    request(:get, "/internal/accounts/#{account_id}/runs#{"?before=#{before.to_i}" if before.present?}")['runs']
  end

  def run(account_id, run_id)
    request(:get, "/internal/accounts/#{account_id}/runs/#{run_id.to_i}")
  end

  def sessions(account_id, filters = {})
    query = filters.to_h.compact_blank.to_query
    request(:get, "/internal/accounts/#{account_id}/sessions#{"?#{query}" if query.present?}")
  end

  def session_turns(account_id, conversation_id)
    # A conversation with no turns yet is a 404, so the turn view can show its empty note.
    request(:get, "/internal/accounts/#{account_id}/sessions/#{conversation_id.to_i}", keep_not_found: true)
  end

  def spend(account_id, days: nil)
    request(:get, "/internal/accounts/#{account_id}/spend#{"?days=#{days.to_i}" if days.present?}")
  end

  def set_caps(account_id, monthly_cap_usd:, conversation_cap_usd:)
    request(:put, "/internal/accounts/#{account_id}/caps",
            { monthly_cap_usd: monthly_cap_usd, conversation_cap_usd: conversation_cap_usd })
  end

  def tests(account_id)
    request(:get, "/internal/accounts/#{account_id}/tests")['tests']
  end

  def start_test(account_id)
    request(:post, "/internal/accounts/#{account_id}/tests")
  end

  def test_cases(account_id, test_id)
    request(:get, "/internal/accounts/#{account_id}/tests/#{test_id.to_i}")['cases']
  end

  def apps(account_id)
    request(:get, "/internal/accounts/#{account_id}/apps")['apps']
  end

  # Answers with the app's own sign-in page, where an admin approves MagpieReply. Shopify also takes the store's
  # address, and an app connected with a key is ready right away.
  def connect_app(account_id, provider, details = {})
    request(:post, "/internal/accounts/#{account_id}/apps/#{provider}/connect", details.presence)
  end

  def disconnect_app(account_id, provider)
    request(:delete, "/internal/accounts/#{account_id}/apps/#{provider}")
  end

  # The sources and the help centers Magpie reads, as the agent sends them.
  def content(account_id)
    request(:get, "/internal/accounts/#{account_id}/sources")
  end

  def sources(account_id)
    content(account_id)['sources']
  end

  # Magpie answers from a website right away, unless use_for_magpie is false.
  def add_website(account_id, url, use_for_magpie: nil)
    request(:post, "/internal/accounts/#{account_id}/sources", { url: url, use_for_magpie: use_for_magpie }.compact)['source']
  end

  def add_file(account_id, upload)
    response = HTTParty.post(
      address("/internal/accounts/#{account_id}/sources"),
      headers: { 'Authorization' => authorization },
      multipart: true,
      body: { file: upload },
      timeout: UPLOAD_TIMEOUT_SECONDS
    )
    parsed(response)['source']
  rescue HTTParty::Error, SocketError, SystemCallError, Net::OpenTimeout, Net::ReadTimeout => e
    raise Error, "Magpie agent unreachable: #{e.class}"
  end

  # An import of another service's pages or products: kind is shopify, zendesk, intercom, notion or confluence.
  # settings holds the Notion pageIds or Confluence spaceKeys to read.
  def add_import(account_id, kind, url: nil, settings: {})
    body = { kind: kind, url: url, settings: settings.presence }.compact
    request(:post, "/internal/accounts/#{account_id}/sources", body, timeout: import_timeout)['source']
  end

  def import_choices(account_id, kind)
    request(:get, "/internal/accounts/#{account_id}/imports/#{ERB::Util.url_encode(kind)}/choices", timeout: import_timeout)['choices']
  end

  def set_import_settings(account_id, source_id, settings)
    request(:patch, "/internal/accounts/#{account_id}/sources/#{source_id.to_i}/settings", settings)['source']
  end

  def read_source(account_id, source_id)
    request(:post, "/internal/accounts/#{account_id}/sources/#{source_id}/read")
  end

  def remove_source(account_id, source_id)
    request(:delete, "/internal/accounts/#{account_id}/sources/#{source_id}")
  end

  def update_inbox(account_id, inbox_id, changes)
    request(:put, "/internal/accounts/#{account_id}/inboxes/#{inbox_id.to_i}", changes)
  end

  # options: contact_id (who Magpie is tried out as) and channel ('chat' or 'email').
  def preview(account_id, messages:, customer:, use_draft:, **options)
    body = { messages: messages, customer: customer, use_draft: use_draft, contact_id: options[:contact_id],
             channel: options.fetch(:channel, 'chat') }
    request(:post, "/internal/accounts/#{account_id}/preview", body)
  end

  def report(account_id, days:, ratings:)
    request(:post, "/internal/accounts/#{account_id}/report", { days: days, ratings: ratings })
  end

  def overview(account_id)
    request(:get, "/internal/accounts/#{account_id}/overview")
  end

  # Shopify's privacy requests. The accounts that connected this store to Magpie, disconnected ones included.
  def shopify_account_ids(shop)
    request(:post, '/internal/shopify/accounts', { shop: shop })['account_ids']
  end

  # Deletes the store's keys, imported products and order lookups, for a store not connected again since triggered_at.
  def redact_shopify_store(shop, triggered_at)
    request(:post, '/internal/shopify/shop-redact', { shop: shop, triggered_at: triggered_at })
  end

  # The orders Magpie looked up for a customer, and the conversations it knows are theirs.
  def shopify_customer_data(account_id, email:, conversation_ids:)
    request(:post, "/internal/accounts/#{account_id}/shopify/customer-data", { email: email, conversation_ids: conversation_ids })
  end

  # Clears Magpie's own records of a customer's conversations.
  def redact_shopify_customer(account_id, email:, conversation_ids:)
    request(:post, "/internal/accounts/#{account_id}/shopify/customer-redact", { email: email, conversation_ids: conversation_ids })
  end

  private

  # rack-timeout ends every web request after RACK_TIMEOUT_SERVICE_TIMEOUT (15 s unless set) in production.
  # Give up one second before it, so the person gets the handled message instead of an error page.
  def import_timeout
    [IMPORT_TIMEOUT_SECONDS, ENV.fetch('RACK_TIMEOUT_SERVICE_TIMEOUT', 15).to_i - 1].min
  end

  def address(path)
    "#{ENV.fetch('MAGPIE_AGENT_URL').chomp('/')}#{path}"
  end

  def authorization
    "Bearer #{ENV.fetch('MAGPIE_AGENT_KEY')}"
  end

  def parsed(response)
    status = SPOKEN_STATUSES[response.code]
    raise Rejected.new(response.parsed_response['error'], status) if status && error_text?(response)
    raise Rejected, rejection_message(response) if response.code.in?([404, 422])
    raise Error, "Magpie agent answered #{response.code}" unless response.success?

    response.parsed_response
  end

  def error_text?(response)
    response.parsed_response.is_a?(Hash) && response.parsed_response['error'].present?
  end

  def rejection_message(response)
    body = response.parsed_response
    body.is_a?(Hash) && body['error'].present? && response.code == 422 ? body['error'] : I18n.t('magpie.ai_agent.source_missing')
  end

  # keep_not_found: a 404 carries a sentence the person should read, not "that source is gone".
  def request(method, path, body = nil, keep_not_found: false, timeout: TIMEOUT_SECONDS)
    response = HTTParty.public_send(
      method,
      address(path),
      headers: { 'Authorization' => authorization, 'Content-Type' => 'application/json' },
      body: body&.to_json,
      timeout: timeout
    )
    raise Rejected.new(response.parsed_response['error'], :not_found) if keep_not_found && response.code == 404 && error_text?(response)

    parsed(response)
  rescue HTTParty::Error, SocketError, SystemCallError, Net::OpenTimeout, Net::ReadTimeout => e
    raise Error, "Magpie agent unreachable: #{e.class}"
  end
end
