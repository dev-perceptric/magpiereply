# Adds the credits from a paid Stripe Checkout. Reads the session fresh from Stripe, and adds each one once.
class Magpie::Billing::CreditPurchaseSync
  def initialize(client: Magpie::Billing.client)
    @client = client
  end

  def sync(session_id)
    session = @client.v1.checkout.sessions.retrieve(session_id, { expand: ['line_items'] })
    credits = paid_credits(session)
    billing = AccountBilling.find_by(account_id: session.client_reference_id)
    return if credits.zero? || billing.nil?

    billing.with_lock do
      next if CreditPurchase.exists?(stripe_checkout_session_id: session_id)

      CreditPurchase.create!(account_id: billing.account_id, stripe_checkout_session_id: session_id, credits: credits)
      billing.update!(bought_credits: billing.bought_credits + credits)
    end
  end

  private

  def paid_credits(session)
    return 0 unless session.mode == 'payment' && session.payment_status == 'paid'

    packs = session.line_items.data.select { |item| item.price.lookup_key == Magpie::Billing::Plans::CREDIT_PACK[:lookup_key] }
    packs.sum(&:quantity) * Magpie::Billing::Plans::CREDIT_PACK[:credits]
  end
end
