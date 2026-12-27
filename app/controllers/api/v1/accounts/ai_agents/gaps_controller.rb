# Questions Magpie missed in one conversation. Anyone who can open the conversation may suggest an answer, say one of
# Magpie's answers is wrong, or wave a question away. Only administrators publish answers.
class Api::V1::Accounts::AiAgents::GapsController < Api::V1::Accounts::AiAgents::BaseController
  skip_before_action :check_admin_authorization?
  before_action :authorize_conversation

  def index
    render json: train_client.gaps(Current.account.id, @conversation.display_id)
  end

  def create
    message = @conversation.messages.outgoing.where(private: false).find(params.require(:message_id))
    return refuse(:not_magpies_answer) unless Magpie::AiAgent.bot_of?(Current.account, message.sender)

    train_client.report_wrong_answer(Current.account.id, @conversation.display_id, question: question_before(message), reply: message.content.to_s)
    head :no_content
  end

  def suggest
    suggestion = params.permit(:question, :answer).to_h.merge(by: Current.user.name)
    train_client.suggest_answer(Current.account.id, @conversation.display_id, params[:id], suggestion)
    head :no_content
  end

  def dismiss
    train_client.dismiss_gap(Current.account.id, @conversation.display_id, params[:id])
    head :no_content
  end

  private

  def authorize_conversation
    @conversation = Current.account.conversations.find_by!(display_id: params.require(:conversation_id))
    authorize @conversation, :show?
  end

  def question_before(message)
    @conversation.messages.incoming.where(id: ...message.id).where.not(content: [nil, '']).reorder(id: :desc).pick(:content).to_s
  end
end
