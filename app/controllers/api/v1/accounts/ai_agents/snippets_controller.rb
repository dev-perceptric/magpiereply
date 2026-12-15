# Content → Snippets: short answers the team writes for Magpie, optionally to close a knowledge gap. Administrators only.
class Api::V1::Accounts::AiAgents::SnippetsController < Api::V1::Accounts::AiAgents::BaseController
  def create
    attrs = snippet_params
    render json: train_client.add_snippet(Current.account.id, title: attrs[:title], body: attrs[:body], gap_id: attrs[:gap_id]), status: :created
  end

  def update
    attrs = snippet_params
    render json: train_client.update_snippet(Current.account.id, params[:id], title: attrs[:title], body: attrs[:body])
  end

  private

  def snippet_params
    params.permit(:title, :body, :gap_id)
  end
end
