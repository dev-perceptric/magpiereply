# AI agent → Connectors and Content: connect the team's Stripe, Linear, HubSpot, Shopify, Cal.com or status page so Magpie can look things up,
# or Notion, Intercom or Atlassian (Confluence) so it can import their pages.
class Api::V1::Accounts::AiAgents::AppsController < Api::V1::Accounts::AiAgents::BaseController
  PROVIDERS = %w[stripe linear hubspot shopify calcom statuspage notion intercom atlassian].freeze

  # Apps whose lookups the team turns on and off one by one, and can try out.
  LOOKUP_PROVIDERS = %w[hubspot].freeze

  before_action :ensure_provider, only: [:connect, :destroy]
  before_action :ensure_lookup_provider, only: [:lookups, :test]

  def index
    render json: { apps: client.apps(Current.account.id) }
  end

  def connect
    render json: client.connect_app(Current.account.id, params[:provider], params.permit(:shop, :api_key).to_h)
  end

  def destroy
    client.disconnect_app(Current.account.id, params[:provider])
    head :ok
  end

  def lookups
    render json: connectors_client.set_app_lookups(Current.account.id, params[:provider], Array(params[:enabled]).map(&:to_s))
  end

  def test
    render json: connectors_client.test_app(Current.account.id, params[:provider], lookup: params[:lookup], email: params[:email])
  end

  private

  def ensure_lookup_provider
    head :not_found unless LOOKUP_PROVIDERS.include?(params[:provider])
  end

  def ensure_provider
    head :not_found unless PROVIDERS.include?(params[:provider])
  end
end
