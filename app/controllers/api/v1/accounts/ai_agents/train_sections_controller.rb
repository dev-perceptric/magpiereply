# Everything that changes how Magpie answers: one draft per section, published together.
class Api::V1::Accounts::AiAgents::TrainSectionsController < Api::V1::Accounts::AiAgents::BaseController
  SECTIONS = %w[basics guidance customer_data attributes escalation procedures].freeze
  STEP = [:id, :kind, :text, :tool, :team].freeze
  PERMITTED = {
    'basics' => [:name, :tone, :length],
    'guidance' => [{ items: [:id, :category, :title, :text, :enabled] }],
    'customer_data' => [{ enabled: [] }],
    'attributes' => [{ items: [:key, :name, :description, :purpose, :enabled, { values: [:name, :description] }] }],
    'escalation' => [{ rules: [:id, :name, :enabled, { conditions: [:field, :op, :value] }, { action: [:kind, :team_id, :priority] }] },
                     { guidance: [:id, :text, :enabled] }],
    'procedures' => [{ items: [:id, :title, :when, :enabled, { inbox_ids: [] }, :inbox_ids,
                               { steps: [*STEP, { then: STEP, otherwise: STEP }] }] }]
  }.freeze

  before_action :ensure_known_section, only: [:show, :update]

  def index
    render json: train_client.train(Current.account.id)
  end

  def show
    render json: train_client.train_section(Current.account.id, params[:section])
  end

  def update
    value = params.require(:value).permit(*PERMITTED.fetch(params[:section])).to_h
    render json: train_client.update_train_section(Current.account.id, params[:section], value, params[:updated_at])
  end

  def publish
    render json: train_client.publish_train(Current.account.id)
  end

  private

  def ensure_known_section
    head :not_found unless SECTIONS.include?(params[:section])
  end
end
