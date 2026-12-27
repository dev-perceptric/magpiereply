# What Magpie remembers about one customer. Anyone who can open the contact may correct or delete it.
class Api::V1::Accounts::Contacts::MagpieMemoriesController < Api::V1::Accounts::Contacts::BaseController
  before_action :memory, except: [:index]

  def index
    render json: { memories: @contact.magpie_memories.newest.map { |memory| shown(memory) } }
  end

  def update
    memory.update!(params.permit(:content))
    render json: { memory: shown(memory) }
  end

  def destroy
    memory.destroy!
    head :no_content
  end

  private

  def memory
    @memory ||= @contact.magpie_memories.find(params[:id])
  end

  def shown(memory)
    { id: memory.id, content: memory.content, updated_at: memory.updated_at.to_i }
  end
end
