# Agents: the account's voice agents and phone numbers, or why voice isn't on. Administrators only.
class Api::V1::Accounts::AiAgents::Voice::OverviewsController < Api::V1::Accounts::AiAgents::Voice::BaseController
  def show
    render json: voice_client.voice(Current.account.id)
  end

  # What the editor offers: voices, languages, models and limits.
  def options
    render json: voice_client.options(Current.account.id)
  end

  # AI training from the inbox.
  def teach
    voice_client.teach(Current.account.id, params.permit(:title, :body, :gap_id, voice_agent_ids: []).to_h)
    head :no_content
  end
end
