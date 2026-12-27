class Magpie::StaffAnswerJob < ApplicationJob
  queue_as :medium
  discard_on ActiveJob::DeserializationError

  def perform(question)
    Magpie::StaffAnswer.new(question).perform
  end
end
