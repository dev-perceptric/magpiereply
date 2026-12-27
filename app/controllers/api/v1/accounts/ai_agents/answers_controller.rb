# Answers: what customers ask most, what the content says to each question, and what only the team can answer.
class Api::V1::Accounts::AiAgents::AnswersController < Api::V1::Accounts::AiAgents::BaseController
  include AiAgentPastConversations

  before_action :check_conversations_choice, only: :search

  def index
    render json: train_client.answers(Current.account.id)
  end

  def search
    found = train_client.search_answers(Current.account.id, conversations: past_conversations(limit: Magpie::PastConversations::BUILD_LIMIT))
    render json: found, status: :accepted
  end

  def answer
    return refuse(:answer_invalid) unless params[:answer].is_a?(String)

    test = ActiveModel::Type::Boolean.new.cast(params[:test]) || false
    render json: train_client.answer_question(Current.account.id, params[:id], params[:answer], test: test)
  end

  def skip
    render json: train_client.skip_question(Current.account.id, params[:id])
  end
end
