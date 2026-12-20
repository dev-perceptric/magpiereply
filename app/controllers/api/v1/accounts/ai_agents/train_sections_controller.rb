# Everything that changes how Magpie answers: one draft per section, published together.
class Api::V1::Accounts::AiAgents::TrainSectionsController < Api::V1::Accounts::AiAgents::BaseController
  SECTIONS = %w[basics guidance customer_data attributes escalation procedures observations saved_replies glossary agent tools].freeze
  STEP = [:id, :kind, :text, :tool, :team].freeze
  PERMITTED = {
    'basics' => [:name, :tone, :length],
    'guidance' => [{ items: [:id, :category, :title, :text, :enabled, :when, :weight, :priority, :raise_effort, :review_tools, { labels: [] },
                             { links: [:kind, :target] }, { observation_ids: [] }, { saved_reply_ids: [] }] }],
    'customer_data' => [{ enabled: [] }],
    'attributes' => [{ items: [:key, :name, :description, :purpose, :enabled, { values: [:name, :description] }] }],
    'escalation' => [{ rules: [:id, :name, :enabled, { conditions: [:field, :op, :value] }, { action: [:kind, :team_id, :priority] }] },
                     { guidance: [:id, :text, :enabled] }],
    'procedures' => [{ items: [:id, :title, :when, :enabled, { inbox_ids: [] }, :inbox_ids,
                               { steps: [*STEP, { then: STEP, otherwise: STEP }] }] }],
    'observations' => [{ items: [:id, :title, :condition, :enabled] }],
    'saved_replies' => [{ items: [:id, :text, :enabled, { observation_ids: [] }] }],
    'glossary' => [{ items: [:id, :term, :meaning, :enabled, { synonyms: [] }] }],
    'agent' => [:persona, :company_summary, :effort, :max_steps, :moderation, :message_review, :tool_review],
    'tools' => [{ consequential: [] }]
  }.freeze

  include AiAgentAttributeSync
  include AiAgentLabelSync

  before_action :ensure_known_section, only: [:show, :update]

  def index
    render json: train_client.train(Current.account.id)
  end

  def show
    section = train_client.train_section(Current.account.id, params[:section])
    render json: section.merge(extras_for(params[:section]))
  end

  def update
    value = params.require(:value).permit(*PERMITTED.fetch(params[:section])).to_h
    value['labels'] = custom_field_labels(value['enabled']) if params[:section] == 'customer_data'
    render json: train_client.update_train_section(Current.account.id, params[:section], value, params[:updated_at])
  end

  def publish
    result = train_client.publish_train(Current.account.id, note: params[:note].presence, by: Current.user.available_name)
    sync_attribute_definitions_if_changed(result['published'])
    sync_labels_after_release(result['published'])
    render json: result
  end

  # What Magpie reads about one of this account's contacts, with the draft or the live customer data.
  def preview_customer
    contact = Current.account.contacts.find_by(id: params[:contact_id])
    return render json: { error: I18n.t('magpie.ai_agent.contact_missing') }, status: :not_found unless contact

    render json: train_client.preview_customer(Current.account.id, contact_id: contact.id,
                                                                   use_draft: ActiveModel::Type::Boolean.new.cast(params[:use_draft]) || false)
  end

  private

  # Account lists a section's page needs next to its value.
  def extras_for(section)
    case section
    when 'customer_data' then { 'custom_fields' => custom_field_choices }
    when 'escalation' then { 'teams' => Current.account.teams.order(:name).map { |team| { id: team.id, name: team.name } } }
    when 'procedures' then { 'teams' => Current.account.teams.order(:name).pluck(:name) }
    else {}
    end
  end

  def contact_attribute_definitions
    Current.account.custom_attribute_definitions.where(attribute_model: 'contact_attribute').order(:attribute_display_name)
  end

  def custom_field_choices
    contact_attribute_definitions.map do |definition|
      { key: "custom:#{definition.attribute_key}", label: definition.attribute_display_name, description: definition.attribute_description }
    end
  end

  # Names for the custom fields a team switched on, so the agent never reads the definitions itself.
  def custom_field_labels(enabled)
    keys = Array(enabled).filter_map { |field| field.delete_prefix('custom:') if field.to_s.start_with?('custom:') }
    contact_attribute_definitions.where(attribute_key: keys).to_h { |definition| [definition.attribute_key, definition.attribute_display_name] }
  end

  def ensure_known_section
    head :not_found unless SECTIONS.include?(params[:section])
  end
end
