# Starts Stripe Checkout for an account's first subscription and returns the page to send the administrator to.
# Plan changes and extra seats after that go through Magpie::Billing::SubscriptionChange.
class Magpie::Billing::Checkout
  def initialize(account:, user:, client: Magpie::Billing.client)
    @account = account
    @user = user
    @client = client
    @prices = Magpie::Billing::Prices.new(client: client)
  end

  def url(plan:, interval:, return_url:)
    session = @client.v1.checkout.sessions.create(
      {
        mode: 'subscription',
        customer: customer_id,
        client_reference_id: @account.id.to_s,
        line_items: [
          { price: @prices.plan(plan, interval), quantity: 1 },
          { price: @prices.ai_conversations(plan, interval) }
        ],
        subscription_data: { metadata: { account_id: @account.id.to_s } },
        allow_promotion_codes: true,
        billing_address_collection: 'auto',
        success_url: "#{return_url}?checkout=success",
        cancel_url: return_url
      }
    )
    session.url
  end

  private

  def customer_id
    billing = @account.billing
    return billing.stripe_customer_id if billing.stripe_customer_id.present?

    customer = @client.v1.customers.create(
      { name: @account.name, email: @user.email, metadata: { account_id: @account.id.to_s } }
    )
    billing.update!(stripe_customer_id: customer.id)
    customer.id
  end
end
