# The OAuth server that lets people connect AI apps to MagpieReply's MCP server. Magpie::McpOauth says when it's on.

# Doorkeeper's own authorization code flow without form_post, because our consent page can only send the browser to an address.
# Set directly, since register warns when it replaces a flow.
Doorkeeper::GrantFlow.flows[:authorization_code] = Doorkeeper::GrantFlow::Flow.new(
  :authorization_code,
  response_type_matches: 'code',
  response_mode_matches: %w[query fragment],
  response_type_strategy: Doorkeeper::Request::Code,
  grant_type_matches: 'authorization_code',
  grant_type_strategy: Doorkeeper::Request::AuthorizationCode
)

Doorkeeper.configure do
  orm :active_record
  api_only
  base_controller 'Api::BaseController'

  # Only a person signed in to the dashboard can connect an app. A personal API token can't.
  resource_owner_authenticator { current_user unless authenticate_by_access_token? }

  issuer ENV.fetch('FRONTEND_URL', nil)
  grant_flows %w[authorization_code]
  force_pkce
  pkce_code_challenge_methods %w[S256]
  client_authentication :none

  access_token_expires_in 1.hour
  use_refresh_token
  hash_token_secrets
  allow_token_introspection false

  # A refreshed token remembers when its connection began, as the rows before it are deleted in time.
  after_successful_strategy_response do |request, _response|
    if request.is_a?(Doorkeeper::OAuth::RefreshTokenRequest)
      previous = request.refresh_token
      request.access_token.update!(connected_at: previous.connected_at || previous.created_at)
    end
  end

  # The same list as Magpie::McpOauth::SCOPES, which can't be loaded this early in the boot.
  default_scopes 'magpie:read', 'magpie:suggest', 'magpie:manage'

  use_client_id_metadata_documents scopes: %w[magpie:read magpie:suggest magpie:manage]
  allow_client_id_metadata_document ->(client_id) { Magpie::McpOauth.allowed_client?(client_id) }
  # Claude Code returns to http://localhost:<port>/callback.
  allow_http_loopback_redirect_uris true

  resource_indicator_validator ->(resources, _client) { resources.all?(Magpie::McpOauth.resource) }
  require_resource_indicator true
end
