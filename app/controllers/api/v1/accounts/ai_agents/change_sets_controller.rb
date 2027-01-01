# Change sets: what AI drafted, waiting for a person to keep or drop. Nothing here publishes.
class Api::V1::Accounts::AiAgents::ChangeSetsController < Api::V1::Accounts::AiAgents::BaseController
  MAX_NOTE = 300
  MAX_CHANGES = 50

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

  # An answer pasted from ChatGPT or another AI app. The agent checks each change and leaves out what it can't use.
  def paste
    note = params[:note].is_a?(String) ? params[:note].strip : ''
    changes = request.request_parameters['changes']
    return refuse(:paste_invalid) unless Magpie::TextUnits.count(note).between?(1, MAX_NOTE) && usable?(changes)

    render json: drafting_client.paste_set(Current.account.id, note: note, changes: changes, by: Current.user.available_name), status: :created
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

  private

  def usable?(changes)
    changes.is_a?(Array) && changes.size.between?(1, MAX_CHANGES) && changes.all?(Hash)
  end
end
