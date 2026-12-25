# Shared by the voice pages. Phone agents have their own training, numbers and calls, apart from the chat agent.
class Api::V1::Accounts::AiAgents::Voice::BaseController < Api::V1::Accounts::AiAgents::BaseController
  private

  def voice_client
    @voice_client ||= Magpie::VoiceClient.new
  end
end
