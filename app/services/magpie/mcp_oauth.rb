# Settings for signing in to MagpieReply from an AI app. It's off until MAGPIE_MCP_URL is set.
class Magpie::McpOauth
  SCOPES = %w[magpie:read magpie:suggest magpie:manage].freeze

  def self.enabled?
    resource.present?
  end

  # The address of the MCP server, the only place a token is good for.
  def self.resource
    ENV.fetch('MAGPIE_MCP_URL', nil)
  end

  # An AI app's client id is the https address of its own details, on a host we trust.
  def self.allowed_client?(client_id)
    uri = URI.parse(client_id)
    hosts = ENV.fetch('MCP_CLIENT_HOSTS', 'claude.ai').split(',').map(&:strip)
    uri.is_a?(URI::HTTPS) && hosts.include?(uri.host)
  rescue URI::InvalidURIError
    false
  end

  # The AI app's own name. Doorkeeper puts the host in front of it.
  def self.client_name(client)
    client.name.delete_prefix("#{client_host(client)}: ")
  end

  # Where the AI app comes from. People see it beside the name, because an app picks its own name.
  def self.client_host(client)
    URI.parse(client.uid).host
  end
end
