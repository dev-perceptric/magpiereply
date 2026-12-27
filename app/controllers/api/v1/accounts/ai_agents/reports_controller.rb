# The Performance page: how Magpie did against the period before, why chats went to people, and what customers thought.
class Api::V1::Accounts::AiAgents::ReportsController < Api::V1::Accounts::AiAgents::BaseController
  DAYS = [7, 30, 90].freeze
  DEFAULT_DAYS = 30
  # As many as the agent service takes. The newest count.
  MAX_RATINGS = 20_000

  def show
    render json: client.report(Current.account.id, days: days, ratings: ratings)
  end

  private

  def days
    DAYS.find { |choice| choice == params[:days].to_i } || DEFAULT_DAYS
  end

  # Ratings from the period and the one before it, by when the customer gave them.
  def ratings
    Current.account.csat_survey_responses.joins(:conversation).filter_by_created_at((days * 2).days.ago..)
           .order(id: :desc).limit(MAX_RATINGS).pluck('conversations.display_id', :rating, :created_at)
           .map { |id, rating, given_at| { conversation_id: id, rating: rating, current: given_at > days.days.ago } }
  end
end
