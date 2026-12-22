# Build my agent: drafts a whole setup from the team's content and, only when asked, its past conversations.
class Api::V1::Accounts::AiAgents::BuildsController < Api::V1::Accounts::AiAgents::BaseController
  include AiAgentPastConversations

  before_action :check_conversations_choice

  def create
    set = drafting_client.build(Current.account.id, conversations: past_conversations(limit: Magpie::PastConversations::BUILD_LIMIT),
                                                    by: Current.user.available_name)
    render json: set, status: :accepted
  end
end
