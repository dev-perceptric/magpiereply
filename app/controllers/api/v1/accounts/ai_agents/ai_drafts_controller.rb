# Draft with AI: new items for one Train page, from the team's content and, only when asked, its past conversations.
class Api::V1::Accounts::AiAgents::AiDraftsController < Api::V1::Accounts::AiAgents::BaseController
  include AiAgentPastConversations

  # Name, tone and length are quicker to pick than to draft.
  SECTIONS = (Magpie::TrainItemParams::AI_SECTIONS - ['basics']).freeze
  MAX_NOTES = 1_000

  before_action :check_input
  before_action :check_conversations_choice

  def create
    set = drafting_client.draft(Current.account.id, section: params[:section], instructions: notes,
                                                    conversations: past_conversations(limit: Magpie::PastConversations::DRAFT_LIMIT),
                                                    by: Current.user.available_name)
    render json: set, status: :accepted
  end

  private

  def notes
    params.fetch(:instructions, '')
  end

  def check_input
    return refuse(:section_invalid) unless SECTIONS.include?(params[:section])

    refuse(:notes_invalid) unless notes.is_a?(String) && Magpie::TextUnits.count(notes) <= MAX_NOTES
  end
end
