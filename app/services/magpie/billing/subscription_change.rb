# Changes the plan, the billing interval or the number of extra seats on an account's subscription. Stripe
# prorates the difference onto the next invoice (moving to yearly is charged right away, since it starts a new
# billing period).
class Magpie::Billing::SubscriptionChange
  class Invalid < StandardError; end

  def initialize(account:, client: Magpie::Billing.client)
    @account = account
    @billing = account.billing
    @client = client
    @prices = Magpie::Billing::Prices.new(client: client)
  end

  def perform(plan:, interval:, extra_seats:)
    check_seats(plan, extra_seats)
    subscription = @client.v1.subscriptions.retrieve(@billing.stripe_subscription_id)
    @client.v1.subscriptions.update(
      subscription.id,
      { items: items(subscription.items.data, plan, interval, extra_seats), proration_behavior: 'create_prorations' }
    )
    Magpie::Billing::SubscriptionSync.new(client: @client).sync(subscription.id)
  end

  private

  def check_seats(plan, extra_seats)
    seats = Magpie::Billing::Plans.fetch(plan)[:seats] + extra_seats
    in_use = @account.account_users.count
    return if seats >= in_use

    raise Invalid, I18n.t('magpie.billing.seats_in_use', seats: seats, in_use: in_use)
  end

  def items(current_items, plan, interval, extra_seats)
    plan_item = Magpie::Billing::Plans.plan_item(current_items)
    ai_item = Magpie::Billing::Plans.ai_conversation_item(current_items)
    seat_item = Magpie::Billing::Plans.seat_item(current_items)

    [
      { id: plan_item.id, price: @prices.plan(plan, interval) },
      { id: ai_item.id, price: @prices.ai_conversations(plan, interval) },
      seat_change(seat_item, interval, extra_seats)
    ].compact
  end

  def seat_change(seat_item, interval, extra_seats)
    return { id: seat_item.id, deleted: true } if seat_item && extra_seats.zero?
    return if extra_seats.zero?

    { id: seat_item&.id, price: @prices.seat(interval), quantity: extra_seats }.compact
  end
end
