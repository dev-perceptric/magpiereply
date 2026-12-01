class Magpie::OnboardingSetupJob < ApplicationJob
  queue_as :default
  retry_on Magpie::AgentClient::Error, wait: :polynomially_longer, attempts: 5

  def perform(account_id, user_id, inbox_id)
    account = Account.find(account_id)
    Magpie::OnboardingSetup.new(account: account, user: User.find(user_id), inbox: account.inboxes.find(inbox_id)).perform
  end
end
