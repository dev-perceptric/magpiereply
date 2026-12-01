# Opens Stripe's billing portal, where an administrator updates the card, downloads invoices or cancels.
class Magpie::Billing::Portal
  def initialize(account:, client: Magpie::Billing.client)
    @account = account
    @client = client
  end

  def url(return_url:)
    @client.v1.billing_portal.sessions.create(
      { customer: @account.billing.stripe_customer_id, return_url: return_url }
    ).url
  end
end
