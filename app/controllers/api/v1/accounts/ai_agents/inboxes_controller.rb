# Off, Draft or Auto, and who Magpie answers, for one of the account's channels.
class Api::V1::Accounts::AiAgents::InboxesController < Api::V1::Accounts::AiAgents::BaseController
  def update
    inbox = Current.account.inboxes.find(params[:inbox_id])
    change = params.permit(:mode, :audience)
    return render json: { error: I18n.t('magpie.ai_agent.inbox_change_missing') }, status: :unprocessable_entity if change.blank?

    ai_agent = Magpie::AiAgent.new(account: Current.account, user: Current.user, client: client)
    render json: apply(ai_agent, inbox, change)
  end

  private

  def apply(ai_agent, inbox, change)
    return ai_agent.set_inbox_audience(inbox, change[:audience]) unless change[:mode]

    ai_agent.set_inbox_mode(inbox, change[:mode], audience: change[:audience])
  end
end
