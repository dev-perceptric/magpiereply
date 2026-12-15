# Content → help center portals: switch each one on or off for Magpie. Administrators only.
class Api::V1::Accounts::AiAgents::PortalsController < Api::V1::Accounts::AiAgents::BaseController
  def update
    use = ActiveModel::Type::Boolean.new.cast(params.permit(:use_for_magpie)[:use_for_magpie])
    render json: train_client.set_portal_use(Current.account.id, params[:slug], use)
  end
end
