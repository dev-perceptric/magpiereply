# Off, Draft or Auto for one of the account's channels.
class Api::V1::Accounts::AiAgents::InboxesController < Api::V1::Accounts::AiAgents::BaseController
  def update
    inbox = Current.account.inboxes.find(params[:inbox_id])
    render json: client.update_inbox_mode(Current.account.id, inbox.id, params.require(:mode))
  end
end
