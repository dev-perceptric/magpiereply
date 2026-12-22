# One privacy request from Shopify: a customer asked to see or delete their data, or a store's data has to go.
# A store can be connected to several accounts, and a customer request becomes one job for each.
#
# account_ids are the accounts whose Shopify integration has this store. magpie adds the ones that connected it to
# Magpie AI; it is false for an account's own custom app, which only covers that account.
# shop/redact for the integration itself is done in the webhook, so only Magpie's side is left here.
class Shopify::PrivacyRequestJob < Shopify::PrivacyJob
  def perform(topic, request, account_ids:, magpie:)
    agent = Magpie::AgentClient.new if magpie && Magpie::AgentClient.configured?
    return agent&.redact_shopify_store(request['shop'], request['triggered_at']) if topic == 'shop/redact'

    ids = account_ids | (agent&.shopify_account_ids(request['shop']) || [])
    ids.each { |id| Shopify::CustomerPrivacyJob.perform_later(id, topic, request['shop'], request['customer']) }
  end
end
