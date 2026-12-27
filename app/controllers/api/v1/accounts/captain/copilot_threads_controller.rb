# A person's own chats with Ask Magpie. The routes keep their upstream names, which the panel calls.
class Api::V1::Accounts::Captain::CopilotThreadsController < Api::V1::Accounts::BaseController
  include Magpie::StaffHelp

  PER_PAGE = 25

  def index
    threads = own_threads.order(updated_at: :desc)
    render json: {
      payload: threads.page(params[:page]).per(PER_PAGE).map(&:push_event_data),
      meta: { total_count: threads.count }
    }
  end

  def create
    thread = own_threads.new(title: params[:message].to_s.squish.truncate(Magpie::StaffThread::TITLE_LENGTH))
    thread.ask(params[:message], open_chat)
    render json: thread.push_event_data
  end

  def stop
    own_threads.find(params[:id]).open_question&.stop
    head :ok
  end
end
