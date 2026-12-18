# AI agent → Content: the websites, files and imports (Shopify, Zendesk, Intercom, Notion, Confluence) Magpie AI reads,
# next to the help center. Administrators only.
class Api::V1::Accounts::AiAgents::SourcesController < Api::V1::Accounts::AiAgents::BaseController
  def index
    content = client.content(Current.account.id)
    render json: { sources: content['sources'], portals: content['portals'] || [] }
  end

  def create
    render json: { source: add_source }, status: :created
  end

  def read
    client.read_source(Current.account.id, params[:id])
    head :ok
  end

  def update
    use = ActiveModel::Type::Boolean.new.cast(params.permit(:use_for_magpie)[:use_for_magpie])
    render json: train_client.set_source_use(Current.account.id, params[:id], use)
  end

  def destroy
    client.remove_source(Current.account.id, params[:id])
    head :ok
  end

  def settings
    render json: { source: client.set_import_settings(Current.account.id, params[:id], import_settings) }
  end

  private

  def add_source
    return client.add_file(Current.account.id, params.require(:file)) if params[:file].present?
    return add_import if params[:kind].present?

    client.add_website(Current.account.id, params.require(:url))
  end

  def add_import
    client.add_import(Current.account.id, params[:kind], url: params[:url], settings: import_settings)
  end

  # The agent names the picks pageIds and spaceKeys. Settings that aren't an object are refused (422).
  def import_settings
    settings = params.fetch(:settings, {})
    raise Magpie::AgentClient::Rejected, I18n.t('magpie.ai_agent.import_settings_invalid') unless settings.is_a?(ActionController::Parameters)

    picks = settings.permit(page_ids: [], space_keys: [])
    { pageIds: picks[:page_ids], spaceKeys: picks[:space_keys] }.compact
  end
end
