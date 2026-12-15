# Off, Draft or Auto for one of the account's channels.
class Api::V1::Accounts::AiAgents::InboxesController < Api::V1::Accounts::AiAgents::BaseController
  def update
    inbox = Current.account.inboxes.find(params[:inbox_id])
    ai_agent = Magpie::AiAgent.new(account: Current.account, user: Current.user, client: client)
    render json: ai_agent.set_inbox_mode(inbox, params.require(:mode))
  end
end
