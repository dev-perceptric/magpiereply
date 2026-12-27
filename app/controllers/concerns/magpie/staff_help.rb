# Magpie's help for staff needs the agent service and the account's switch for it (captain_tasks, on by default).
module Magpie::StaffHelp
  extend ActiveSupport::Concern

  included do
    before_action :ensure_staff_help

    # Rails tries the last handler first, so the narrower Rejected comes after Error.
    rescue_from Magpie::AgentClient::Error do
      render json: { error: I18n.t('magpie.ai_agent.unreachable') }, status: :bad_gateway
    end

    rescue_from Magpie::AgentClient::Rejected do |error|
      render json: { error: error.message }, status: error.status
    end
  end

  private

  def ensure_staff_help
    return if Magpie::AgentClient.configured? && Current.account.feature_enabled?('captain_tasks')

    render json: { error: I18n.t('magpie.staff.unavailable') }, status: :unprocessable_entity
  end

  def own_threads
    Magpie::StaffThread.where(account: Current.account, user: Current.user)
  end

  # The chat the person has open while they ask.
  def open_chat
    return if params[:conversation_id].blank?

    chat = Current.account.conversations.find_by!(display_id: params[:conversation_id])
    authorize chat, :show?
    chat
  end
end
