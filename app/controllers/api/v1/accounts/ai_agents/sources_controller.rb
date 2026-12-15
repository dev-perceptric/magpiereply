# Settings → AI agent → Knowledge: the websites and files Magpie AI reads, next to the help center. Administrators only.
class Api::V1::Accounts::AiAgents::SourcesController < Api::V1::Accounts::AiAgents::BaseController
  def index
    content = client.content(Current.account.id)
    render json: { sources: content['sources'], portals: content['portals'] || [] }
  end

  def create
    source = if params[:file].present?
               client.add_file(Current.account.id, params.require(:file))
             else
               client.add_website(Current.account.id, params.require(:url))
             end
    render json: { source: source }, status: :created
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
end
