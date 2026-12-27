# The reply box's AI buttons. The route keeps its upstream name.
class Api::V1::Accounts::Captain::TasksController < Api::V1::Accounts::BaseController
  include Magpie::StaffHelp

  before_action :check_authorization
  before_action :load_conversation
  before_action :check_operation, only: [:rewrite, :follow_up]

  def rewrite
    render json: help.write(params[:operation], text: params[:content])
  end

  def summarize
    render json: help.write('summarize')
  end

  def reply_suggestion
    render json: help.write('reply_suggestion')
  end

  def follow_up
    change = { result: params.dig(:follow_up_context, :last_response).to_s, request: params[:message].to_s }
    render json: help.write(operation, change: change)
  end

  private

  def help
    Magpie::WritingHelp.new(account: Current.account, user: Current.user, conversation: @conversation)
  end

  def operation
    action_name == 'follow_up' ? params.dig(:follow_up_context, :event_name) : params[:operation]
  end

  def check_operation
    return if Magpie::WritingHelp::OPERATIONS.include?(operation)

    render json: { error: I18n.t('magpie.staff.unknown_operation') }, status: :unprocessable_entity
  end

  def load_conversation
    return if params[:conversation_display_id].blank? && %w[rewrite follow_up].include?(action_name)

    @conversation = Current.account.conversations.find_by!(display_id: params[:conversation_display_id])
    authorize @conversation, :show?
  end

  def check_authorization
    authorize(:'captain/tasks')
  end
end
