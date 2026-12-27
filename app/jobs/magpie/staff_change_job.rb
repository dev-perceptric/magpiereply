# Carries out a change a person approved in Ask Magpie.
class Magpie::StaffChangeJob < ApplicationJob
  queue_as :medium
  discard_on ActiveJob::DeserializationError

  def perform(card)
    # The chats say who changed them.
    Current.user = card.thread.user
    Magpie::StaffChange.new(card).carry_out
  ensure
    Current.reset
  end
end
