# One phone agent: its draft, publishing it, and test calls from the browser. Administrators only.
class Api::V1::Accounts::AiAgents::Voice::AgentsController < Api::V1::Accounts::AiAgents::Voice::BaseController
  def show
    render json: voice_client.agent(Current.account.id, params[:id])
  end

  def create
    # The agent works for the account's Magpie bot, which a business that only wants calls may not have yet.
    Magpie::AiAgent.new(account: Current.account, user: Current.user).ensure_connected
    render json: voice_client.create_agent(Current.account.id, params.permit(:name, :job, :timezone, :from_chat).to_h), status: :created
  end

  # The agent service checks every field of the draft, so it goes there as it came.
  def update
    render json: voice_client.save_agent(Current.account.id, params[:id], draft: params.require(:draft).to_unsafe_h, updated_at: params[:updated_at])
  end

  def destroy
    voice_client.delete_agent(Current.account.id, params[:id])
    head :no_content
  end

  def publish
    render json: voice_client.publish_agent(Current.account.id, params[:id])
  end

  def start_test
    render json: voice_client.start_test(Current.account.id, params[:id]), status: :created
  end

  def end_test
    render json: voice_client.end_test(Current.account.id, params[:id], params[:call_id], params[:seconds].to_f)
  end
end
