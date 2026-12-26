# Change sets: what AI drafted, waiting for a person to keep or drop. Nothing here publishes.
class Api::V1::Accounts::AiAgents::ChangeSetsController < Api::V1::Accounts::AiAgents::BaseController
  def index
    render json: drafting_client.change_sets(Current.account.id)
  end

  def show
    render json: drafting_client.change_set(Current.account.id, params[:id])
  end

  # How many AI requests and builds the team has left this month.
  def usage
    render json: drafting_client.usage(Current.account.id)
  end

  def keep
    render json: drafting_client.keep_set(Current.account.id, params[:id], by: Current.user.available_name)
  end

  def drop
    render json: drafting_client.drop_set(Current.account.id, params[:id], by: Current.user.available_name)
  end

  # Takes a kept set back out of the draft.
  def undo
    render json: drafting_client.undo_set(Current.account.id, params[:id], by: Current.user.available_name)
  end
end
