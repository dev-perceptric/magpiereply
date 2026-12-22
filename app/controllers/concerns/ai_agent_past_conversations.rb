# Past conversations go to the AI only when the person switched that on for this one request.
module AiAgentPastConversations
  extend ActiveSupport::Concern

  private

  def check_conversations_choice
    refuse(:include_conversations_invalid) unless params[:include_conversations].in?([true, false])
  end

  def past_conversations(limit:)
    return [] unless params[:include_conversations]

    Magpie::PastConversations.new(Current.account).recent(limit: limit)
  end
end
