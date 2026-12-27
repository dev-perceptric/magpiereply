# Ask Magpie chats quote customers, so they're deleted 180 days after the last question.
class Magpie::RemoveOldStaffThreadsJob < ApplicationJob
  queue_as :purgable

  def perform
    Magpie::StaffThread.where(updated_at: ..Magpie::StaffThread::KEPT_FOR.ago).find_each(&:destroy!)
  end
end
