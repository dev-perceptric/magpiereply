# The Preview panel: Magpie answers a made-up conversation without writing anything anywhere.
class Api::V1::Accounts::AiAgents::PreviewsController < Api::V1::Accounts::AiAgents::BaseController
  CHANNELS = %w[chat email].freeze

  def create
    permitted = params.permit(:use_draft, :contact_id, :channel, messages: [:role, :content], customer: [:email, :verified])
    channel = permitted.fetch(:channel, 'chat')
    return render json: { error: I18n.t('magpie.ai_agent.invalid_channel') }, status: :unprocessable_entity unless CHANNELS.include?(channel)

    render json: client.preview(
      Current.account.id,
      messages: permitted.fetch(:messages, []).map(&:to_h),
      customer: customer(permitted.fetch(:customer, {})),
      use_draft: ActiveModel::Type::Boolean.new.cast(permitted[:use_draft]) || false,
      contact_id: contact_id(permitted[:contact_id]),
      channel: channel
    )
  end

  private

  # The contact Magpie is tried out as; it has to belong to this account.
  def contact_id(id)
    id.present? ? Current.account.contacts.find(id).id : nil
  end

  def customer(permitted)
    { email: permitted[:email].presence, verified: ActiveModel::Type::Boolean.new.cast(permitted[:verified]) || false }.compact
  end
end
