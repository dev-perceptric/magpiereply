# The OAuth server that lets people connect AI apps to MagpieReply's MCP server. Magpie::McpOauth says when it's on.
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

  # The same list as Magpie::McpOauth::SCOPES, which can't be loaded this early in the boot.
  default_scopes 'magpie:read', 'magpie:suggest', 'magpie:manage'

  use_client_id_metadata_documents scopes: %w[magpie:read magpie:suggest magpie:manage]
  allow_client_id_metadata_document ->(client_id) { Magpie::McpOauth.allowed_client?(client_id) }
  # Claude Code returns to http://localhost:<port>/callback.
  allow_http_loopback_redirect_uris true

  resource_indicator_validator ->(resources, _client) { resources.all?(Magpie::McpOauth.resource) }
  require_resource_indicator true
end
