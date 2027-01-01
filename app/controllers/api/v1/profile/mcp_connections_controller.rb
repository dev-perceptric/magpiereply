# The AI apps a person signed in to MagpieReply from. An app is one connection, however many tokens it has.
class Api::V1::Profile::McpConnectionsController < Api::BaseController
  include MfaEnforcementGuard

  before_action :check_user_mfa_enforcement, if: :authenticate_by_access_token?

  # The dashboard asks this to find out whether signing in from an AI app is on.
  def index
    enabled = Magpie::McpOauth.enabled?
    render json: { enabled: enabled, url: Magpie::McpOauth.resource, connections: enabled ? connections : [] }
  end

  def destroy
    return head :not_found unless Magpie::McpOauth.enabled?

    # Codes go first. A code traded at this very moment then leaves its token in time for the second step.
    ended = [Doorkeeper::AccessGrant, Doorkeeper::AccessToken].sum { |model| model.revoke_all_for(params[:id], current_user) }
    head ended.positive? ? :ok : :not_found
  end

  private

  def connections
    connections = usable_tokens.includes(:application).group_by(&:application).map do |client, tokens|
      {
        id: client.id,
        name: Magpie::McpOauth.client_name(client),
        host: Magpie::McpOauth.client_host(client),
        connected_at: tokens.map { |token| token.connected_at || token.created_at }.min
      }
    end
    connections.sort_by { |connection| connection[:connected_at] }
  end

  # A token that has expired still counts while the app can trade its refresh token for a new one.
  def usable_tokens
    tokens = current_user.oauth_access_tokens
    tokens.not_expired.or(tokens.where(revoked_at: nil).where.not(refresh_token: nil))
  end
end
