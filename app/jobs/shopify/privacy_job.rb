# What Shopify's privacy jobs share. Shopify gives 30 days to finish a request, so a job that fails (Magpie's agent
# restarting, email down) runs again for about a day and a half before it counts as failed.
class Shopify::PrivacyJob < ApplicationJob
  queue_as :low
  # The arguments name a customer.
  self.log_arguments = false

  retry_on StandardError, wait: :polynomially_longer, attempts: 15
end
