# Changes the plan or the billing interval on an account's subscription. Stripe prorates the difference onto the next
# invoice (moving to yearly is charged right away, since it starts a new billing period). Before the first payment,
# nothing is charged until the free days end.
class Magpie::Billing::SubscriptionChange
  def initialize(account:, client: Magpie::Billing.client)
    @billing = account.billing
    @client = client
    @prices = Magpie::Billing::Prices.new(client: client)
  end

  def perform(plan:, interval:)
    subscription = @client.v1.subscriptions.retrieve(@billing.stripe_subscription_id)
    plan_item = Magpie::Billing::Plans.plan_item(subscription.items.data)
    @client.v1.subscriptions.update(
      subscription.id,
      {
        items: [{ id: plan_item.id, price: @prices.plan(plan, interval) }],
        proration_behavior: 'create_prorations',
        # Said again so a move between monthly and yearly can't end the free days early.
        trial_end: (subscription.trial_end if subscription.status == 'trialing')
      }.compact
    )
    Magpie::Billing::SubscriptionSync.new(client: @client).sync(subscription.id)
  end
end
