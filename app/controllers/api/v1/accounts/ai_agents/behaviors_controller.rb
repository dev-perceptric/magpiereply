# How Magpie sounds and acts: a draft admins edit, and the live copy customers meet once it's published.
class Api::V1::Accounts::AiAgents::BehaviorsController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: client.behavior(Current.account.id)
  end

  def update
    render json: client.update_behavior(Current.account.id, behavior_params)
  end

  def publish
    render json: client.publish_behavior(Current.account.id)
  end

  private

  def behavior_params
    permitted = params.permit(:name, :tone, :instructions, :updated_at, handoff_rules: [])
    {
      name: permitted[:name],
      tone: permitted[:tone],
      instructions: permitted[:instructions],
      handoff_rules: permitted[:handoff_rules] || [],
      updated_at: permitted[:updated_at]
    }
  end
end
