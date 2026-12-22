# One drafted change: keep it (as drafted or with the person's edits) or drop it.
class Api::V1::Accounts::AiAgents::ChangesController < Api::V1::Accounts::AiAgents::BaseController
  include Magpie::TrainItemParams

  before_action :check_section, only: [:keep]
  before_action :check_value, only: [:keep]

  def keep
    render json: drafting_client.keep_change(Current.account.id, params[:id], section: params[:section], value: @value,
                                                                              by: Current.user.available_name)
  end

  def drop
    render json: drafting_client.drop_change(Current.account.id, params[:id], by: Current.user.available_name)
  end

  private

  def check_section
    refuse(:section_invalid) unless AI_SECTIONS.include?(params[:section])
  end

  # An edited value may hold only the fields its section takes. A field outside them is refused, so an edit is
  # never kept with part of it missing.
  def check_value
    return if params[:value].nil?

    fields = ITEM_PERMITTED[params[:section]]
    return refuse(:value_invalid) unless fields && params[:value].is_a?(ActionController::Parameters)

    @value = params[:value].permit(*fields).to_h
    refuse(:value_invalid) unless @value == params[:value].to_unsafe_h
  end
end
