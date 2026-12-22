# Ask AI: a change in plain words, answered with a change set that is still being drafted.
class Api::V1::Accounts::AiAgents::AsksController < Api::V1::Accounts::AiAgents::BaseController
  MAX_REQUEST = 1_000

  before_action :check_request
  before_action :check_page_and_turn

  def create
    set = drafting_client.ask(Current.account.id, request: params[:request], page: params[:page], turn_id: params[:turn_id],
                                                  by: Current.user.available_name)
    render json: set, status: :accepted
  end

  private

  def check_request
    words = params[:request]
    refuse(:request_invalid) unless words.is_a?(String) && words.present? && Magpie::TextUnits.count(words) <= MAX_REQUEST
  end

  def check_page_and_turn
    return refuse(:section_invalid) unless params[:page].nil? || Magpie::TrainItemParams::AI_SECTIONS.include?(params[:page])

    refuse(:turn_invalid) unless params[:turn_id].nil? || params[:turn_id].is_a?(Integer)
  end
end
