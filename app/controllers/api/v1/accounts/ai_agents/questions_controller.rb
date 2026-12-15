# Test → Question sets: questions with the answer a good reply should give, graded against the draft. Administrators only.
class Api::V1::Accounts::AiAgents::QuestionsController < Api::V1::Accounts::AiAgents::BaseController
  def index
    render json: train_client.questions(Current.account.id)
  end

  def create
    attrs = question_params
    render json: train_client.add_question(Current.account.id, question: attrs[:question], expected: attrs[:expected]), status: :created
  end

  def destroy
    train_client.remove_question(Current.account.id, params[:id])
    head :no_content
  end

  def run
    render json: train_client.run_questions(Current.account.id), status: :accepted
  end

  private

  def question_params
    params.permit(:question, :expected)
  end
end
