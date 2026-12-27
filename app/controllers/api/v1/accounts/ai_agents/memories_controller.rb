# Everything Magpie remembers about the account's customers, to clear it at once.
class Api::V1::Accounts::AiAgents::MemoriesController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: { count: Current.account.magpie_memories.count }
  end

  def destroy
    Current.account.magpie_memories.in_batches.delete_all
    head :no_content
  end
end
