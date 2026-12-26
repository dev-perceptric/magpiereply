# The refund card above the reply box. Anyone who can open the conversation sees it. The agent service decides who may
# approve: administrators, and the account's refund team.
class Api::V1::Accounts::AiAgents::ActionsController < Api::V1::Accounts::AiAgents::BaseController
  skip_before_action :check_admin_authorization?
  before_action :authorize_conversation

  def index
    render json: { actions: actions_client.actions(Current.account.id, conversation_id: @conversation.display_id, actor: actor) }
  end

  def decide
    attributes = params.permit(:fingerprint, :customer_message).to_h.merge(conversation_id: @conversation.display_id, actor: actor)
    render json: { action: actions_client.decide(Current.account.id, params[:id], params[:decision], attributes) }
  end

  private

  def authorize_conversation
    @conversation = Current.account.conversations.find_by!(display_id: params.require(:conversation_id))
    authorize @conversation, :show?
  end

  # Who is asking comes from the session, never from the request.
  def actor
    {
      id: Current.user.id,
      name: Current.user.name,
      admin: Current.account_user.administrator?,
      team_ids: Current.user.teams.where(account_id: Current.account.id).pluck(:id)
    }
  end

  def actions_client
    @actions_client ||= Magpie::ActionsClient.new
  end
end
