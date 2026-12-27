# Topics, on the reports page. The dashboard calls them monitors in its code.
class Api::V1::Accounts::MonitorsController < Api::V1::Accounts::BaseController
  RESULTS_PER_PAGE = 20
  SECONDS_BETWEEN_PREVIEWS = 10
  RECENT = 7.days

  before_action :check_admin_authorization?
  before_action :ensure_available, only: [:create, :resume, :retry_evaluations, :preview]
  before_action :fetch_topic, only: [:show, :update, :destroy, :timeseries, :conversations, :retry_evaluations, :resume]
  before_action :ensure_unchanged, only: [:update, :resume]

  rescue_from(Magpie::TopicChart::InvalidParameters) { refuse('invalid_parameters') }

  def index
    topics = Current.account.magpie_topics
    topics = topics.active if params[:active] == 'true'
    page = topics.order(created_at: :desc).page(params[:page]).per(RESULTS_PER_PAGE)
    render json: { payload: page.map { |topic| attributes_of(topic).merge(recent_count: recent_count(topic)) },
                   meta: { total_count: page.total_count, page: page.current_page, configured: available? } }
  end

  def show
    render json: attributes_of(@topic)
  end

  def create
    return refuse('monitor_limit') if at_limit?

    topic = Current.account.magpie_topics.create!(topic_params.merge(covered_from: Magpie::Topic::FIRST_LOOK.ago))
    topic.look_back(topic.covered_from)
    render json: attributes_of(topic)
  end

  def update
    return refuse('slack_channel') if topic_params[:slack_channel_id].present? && !slack_channel?(topic_params[:slack_channel_id])

    @topic.assign_attributes(topic_params)
    @topic.condition_changed? ? @topic.change_condition(topic_params) : @topic.save!
    @topic.pause if params[:paused] == true
    render json: attributes_of(@topic)
  end

  def destroy
    @topic.destroy!
    head :ok
  end

  def timeseries
    buckets = Magpie::TopicChart.new(@topic, params).buckets
    render json: { monitor: attributes_of(@topic), buckets: buckets, interval: params[:interval],
                   total_count: buckets.sum { |bucket| bucket[:count] }, data_revision: revision }
  end

  def conversations
    # The bar was counted before the newest matches came in.
    return render json: { error: 'monitor_changed' }, status: :conflict if params[:data_revision].to_i != revision

    page = Magpie::TopicChart.new(@topic, params).conversations(params[:bucket_start]).page(params[:page]).per(RESULTS_PER_PAGE)
    render json: { payload: records(page.to_a), meta: { current_page: page.current_page, total_count: page.total_count } }
  end

  def retry_evaluations
    @topic.looked_back_at ? @topic.update!(error_code: nil) : @topic.look_back(@topic.covered_from)
    head :ok
  end

  def resume
    return refuse('monitor_limit') if at_limit?

    @topic.resume(catch_up: params[:mode] == 'catch_up') if @topic.paused_at
    render json: attributes_of(@topic)
  end

  def preview
    condition = params.require(:condition).to_s.first(Magpie::Topic::MAX_CONDITION_LENGTH)
    waiting_key = "MAGPIE_TOPIC_PREVIEW_WAIT::#{Current.account.id}"
    unless Redis::Alfred.set(waiting_key, 1, nx: true, ex: SECONDS_BETWEEN_PREVIEWS)
      return render json: { error: 'preview_rate_limit', retry_after: SECONDS_BETWEEN_PREVIEWS }, status: :too_many_requests
    end

    token = SecureRandom.uuid
    Redis::Alfred.setex(Magpie::PreviewTopicJob.key(Current.account, token), { status: 'pending' }.to_json, Magpie::PreviewTopicJob::KEPT_FOR)
    Magpie::PreviewTopicJob.perform_later(Current.account, token, condition)
    render json: { token: token, retry_after: SECONDS_BETWEEN_PREVIEWS }
  end

  def preview_status
    saved = Redis::Alfred.get(Magpie::PreviewTopicJob.key(Current.account, params[:token]))
    return head :not_found if saved.nil?

    result = JSON.parse(saved)
    ids = result.delete('conversation_ids')
    if ids
      matching = Current.account.conversations.where(id: ids).includes(:assignee, :contact, :inbox).order(created_at: :desc)
      result['payload'] = records(matching.to_a)
    end
    render json: result
  end

  private

  def fetch_topic
    @topic = Current.account.magpie_topics.find(params[:id])
  end

  def topic_params
    params.permit(:name, :condition, :icon, :icon_color, :slack_channel_id)
  end

  def available?
    Magpie::AgentClient.available_to?(Current.account)
  end

  def ensure_available
    refuse('not_configured') unless available?
  end

  # Someone else changed it since this person opened it.
  def ensure_unchanged
    return if params[:collection_version].nil? || params[:collection_version].to_i == @topic.version

    render json: { error: 'monitor_changed' }, status: :conflict
  end

  def at_limit?
    Current.account.magpie_topics.active.count >= Magpie::Topic::MAX_ACTIVE
  end

  def slack_channel?(channel_id)
    hook = Integrations::Hook.find_by(account: Current.account, app_id: 'slack')
    hook.present? && Integrations::Slack::ChannelBuilder.new(hook: hook).join(channel_id)
  end

  def refuse(code)
    render json: { error: code }, status: :unprocessable_entity
  end

  def attributes_of(topic)
    topic.slice(:id, :name, :condition, :icon, :icon_color, :slack_channel_id).merge(
      paused_at: topic.paused_at&.to_i,
      collection_version: topic.version,
      processing: { state: topic.state, errors: topic.error_code.present?, error_codes: [topic.error_code].compact }
    )
  end

  # A paused topic counts the week before the pause.
  def recent_count(topic)
    till = topic.paused_at || Time.current
    topic.matches.joins(:conversation).where(conversations: { created_at: (till - RECENT)..till }).count
  end

  def revision
    @topic.matches.maximum(:id).to_i
  end

  def records(conversations)
    serializer = V2::Reports::DrilldownRecordSerializer.new(Current.account, 'conversations_count', false, conversations)
    conversations.map { |conversation| serializer.serialize(conversation) }
  end
end
