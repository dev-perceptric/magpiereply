# One-button setup: reads the team's content and, only when asked, its past conversations, then fills in the agent.
class Api::V1::Accounts::AiAgents::AutoSetupsController < Api::V1::Accounts::AiAgents::BaseController
  include AiAgentPastConversations

  before_action :check_conversations_choice, only: :create

  def show
    render json: drafting_client.auto_setup(Current.account.id)
  end

  def create
    setup = drafting_client.start_setup(Current.account.id, conversations: past_conversations(limit: Magpie::PastConversations::BUILD_LIMIT),
                                                            by: Current.user.available_name)
    render json: setup, status: :accepted
  end
end
