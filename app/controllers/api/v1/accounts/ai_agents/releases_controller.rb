# The versions of Magpie's setup that were published, and rolling back to one of them.
class Api::V1::Accounts::AiAgents::ReleasesController < Api::V1::Accounts::AiAgents::BaseController
  include AiAgentAttributeSync
  include AiAgentLabelSync

  def index
    render json: train_client.releases(Current.account.id)
  end

  def rollback
    result = train_client.rollback_release(Current.account.id, params[:number], by: Current.user.available_name)
    sync_attribute_definitions_if_changed(result.dig('release', 'sections'))
    sync_labels_after_release(result.dig('release', 'sections'))
    render json: result
  end
end
