# The lines of one Ask Magpie chat, and the next question in it.
class Api::V1::Accounts::Captain::CopilotMessagesController < Api::V1::Accounts::BaseController
  include Magpie::StaffHelp

  PER_PAGE = 100

  before_action :load_thread

  def index
    render json: {
      payload: @thread.messages.page(params[:page]).per(PER_PAGE).map(&:push_event_data),
      meta: { total_count: @thread.messages.count }
    }
  end

  def create
    return render json: { error: I18n.t('magpie.staff.busy') }, status: :unprocessable_entity if @thread.open_question

    render json: @thread.ask(params[:message], open_chat).push_event_data
  end

  private

  def load_thread
    @thread = own_threads.find(params[:copilot_thread_id])
  end
end
