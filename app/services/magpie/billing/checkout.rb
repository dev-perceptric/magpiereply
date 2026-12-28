# Starts Stripe Checkout and returns the page to send the administrator to: for an account's first subscription, or for
# extra credits. Plan changes go through Magpie::Billing::SubscriptionChange.
class Magpie::Billing::Checkout
  MAX_PACKS = 50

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
        line_items: [{ price: @prices.plan(plan, interval), quantity: 1 }],
        # An early choice keeps the rest of the free trial: Stripe takes the first payment when it ends.
        subscription_data: { metadata: { account_id: @account.id.to_s }, trial_end: @account.billing.first_charge_at&.to_i }.compact,
        allow_promotion_codes: true,
        billing_address_collection: 'auto',
        success_url: "#{return_url}?checkout=success",
        cancel_url: return_url
      }
    )
    session.url
  end

  # A single payment. The team picks how many packs on Stripe's page, and the invoice joins the others in the portal.
  def credits_url(return_url:)
    session = @client.v1.checkout.sessions.create(
      {
        mode: 'payment',
        customer: customer_id,
        client_reference_id: @account.id.to_s,
        line_items: [{ price: @prices.credit_pack, quantity: 1, adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_PACKS } }],
        invoice_creation: { enabled: true },
        success_url: "#{return_url}?checkout=credits",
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
