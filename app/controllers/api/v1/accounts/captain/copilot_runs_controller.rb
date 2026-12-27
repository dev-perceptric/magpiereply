# The person's decision on a change Ask Magpie proposed. Only the person who asked can approve it.
class Api::V1::Accounts::Captain::CopilotRunsController < Api::V1::Accounts::BaseController
  include Magpie::StaffHelp

  before_action :load_card

  def approve
    decided(Magpie::StaffChange.new(@card).approve)
  end

  def reject
    decided(Magpie::StaffChange.new(@card).reject)
  end

  private

  def load_card
    @card = Magpie::StaffMessage.assistant_approval.where(thread: own_threads).find(params[:id])
  end

  # The panel shows the card as it stands now, also when the decision came too late.
  def decided(counted)
    card = @card.reload.push_event_data
    return render json: card if counted

    render json: { error: I18n.t('magpie.staff.change.too_late'), message: card }, status: :unprocessable_entity
  end
end
