# AI agent → Data and Content: connect the team's Stripe, Linear, HubSpot or Shopify so Magpie can look things up,
# or Notion, Intercom or Atlassian (Confluence) so it can import their pages.
class Api::V1::Accounts::AiAgents::AppsController < Api::V1::Accounts::AiAgents::BaseController
  PROVIDERS = %w[stripe linear hubspot shopify notion intercom atlassian].freeze

  before_action :ensure_provider, only: [:connect, :destroy]

  def index
    render json: { apps: client.apps(Current.account.id) }
  end

  def connect
    render json: { authorize_url: client.connect_app(Current.account.id, params[:provider], shop: params[:shop]) }
  end

  def destroy
    client.disconnect_app(Current.account.id, params[:provider])
    head :ok
  end

  private

  def ensure_provider
    head :not_found unless PROVIDERS.include?(params[:provider])
  end
end
