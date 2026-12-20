# The monthly limit and the per-conversation limit on what Magpie may spend.
class Api::V1::Accounts::AiAgents::CapsController < Api::V1::Accounts::AiAgents::BaseController
  def update
    caps = params.permit(:monthly_cap_usd, :conversation_cap_usd)
    render json: client.set_caps(
      Current.account.id,
      monthly_cap_usd: number(caps[:monthly_cap_usd]),
      conversation_cap_usd: number(caps[:conversation_cap_usd])
    )
  end

  private

  def number(value)
    value.nil? || value == '' ? nil : BigDecimal(value.to_s).to_f
  rescue ArgumentError
    value
  end
end
