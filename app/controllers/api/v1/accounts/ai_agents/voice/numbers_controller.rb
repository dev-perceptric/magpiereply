# Phone numbers: a new one, the team's own from Twilio, and which agent answers each. Administrators only.
class Api::V1::Accounts::AiAgents::Voice::NumbersController < Api::V1::Accounts::AiAgents::Voice::BaseController
  TWILIO_FIELDS = [:number, :account_sid, :api_key_sid, :api_key_secret, :region].freeze

  def create
    attributes = params.permit(:label, *TWILIO_FIELDS).to_h.symbolize_keys
    render json: voice_client.add_number(Current.account.id, attributes), status: :created
  end

  def update
    render json: voice_client.assign_number(Current.account.id, params[:id], params[:agent_id].presence&.to_i)
  end

  def destroy
    voice_client.release_number(Current.account.id, params[:id])
    head :no_content
  end
end
