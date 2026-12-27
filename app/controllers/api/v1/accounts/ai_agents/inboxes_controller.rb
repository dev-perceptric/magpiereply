# Off, Draft or Auto for one of the account's channels, and how Magpie works there. The agent service checks the values.
class Api::V1::Accounts::AiAgents::InboxesController < Api::V1::Accounts::AiAgents::BaseController
  SETTINGS = [:mode, :audience, :hours, :max_replies, :quiet_action, :quiet_minutes, :quiet_message, :handoff_message,
              :hold_templates, :ai_label, :show_sources, :read_pictures, :read_voice_notes].freeze

  def update
    inbox = Current.account.inboxes.find(params[:inbox_id])
    changes = params.permit(*SETTINGS).to_h.symbolize_keys
    return render json: { error: I18n.t('magpie.ai_agent.inbox_change_missing') }, status: :unprocessable_entity if changes.blank?

    render json: Magpie::AiAgent.new(account: Current.account, user: Current.user, client: client).update_inbox(inbox, changes)
  end
end
