# Settings → Billing: the trial, the plan, seats, AI conversations and the way to Stripe. Administrators only, and
# reachable while the account is locked so an administrator can pick a plan.
class Api::V1::Accounts::BillingsController < Api::V1::Accounts::BaseController
  skip_before_action :check_billing_lock
  before_action :check_admin_authorization?
  before_action :fetch_billing
  before_action :check_plan_params, only: [:checkout, :update]

  rescue_from Stripe::StripeError, Magpie::Billing::Prices::MissingPrice do |error|
    Rails.logger.error("[Magpie::Billing] #{error.class}: #{error.message}")
    render json: { error: I18n.t('magpie.billing.stripe_error') }, status: :bad_gateway
  end

  def show; end

  def checkout
    return render json: { error: I18n.t('magpie.billing.already_subscribed') }, status: :unprocessable_entity if @billing.subscribed?

    url = Magpie::Billing::Checkout.new(account: Current.account, user: Current.user)
                                   .url(plan: params[:plan], interval: params[:interval], return_url: billing_page_url)
    render json: { url: url }
  end

  def portal
    return render json: { error: I18n.t('magpie.billing.no_customer') }, status: :unprocessable_entity if @billing.stripe_customer_id.blank?

    render json: { url: Magpie::Billing::Portal.new(account: Current.account).url(return_url: billing_page_url) }
  end

  def update
    return render json: { error: I18n.t('magpie.billing.not_subscribed') }, status: :unprocessable_entity unless @billing.subscribed?

    @billing = Magpie::Billing::SubscriptionChange.new(account: Current.account)
                                                  .perform(plan: params[:plan], interval: params[:interval], extra_seats: extra_seats)
    render :show
  rescue Magpie::Billing::SubscriptionChange::Invalid => e
    render json: { error: e.message }, status: :unprocessable_entity
  end

  private

  def fetch_billing
    @billing = Current.account.billing if Magpie::Billing.enabled?
    head :not_found if @billing.nil?
  end

  def check_plan_params
    return if Magpie::Billing::Plans.names.include?(params[:plan]) && Magpie::Billing::Plans::INTERVALS.include?(params[:interval])

    render json: { error: I18n.t('magpie.billing.invalid_plan') }, status: :unprocessable_entity
  end

  def extra_seats
    value = params.fetch(:extra_seats, @billing.extra_seats)
    Integer(value.to_s, 10).clamp(0, nil)
  rescue ArgumentError
    raise Magpie::Billing::SubscriptionChange::Invalid, I18n.t('magpie.billing.invalid_seats')
  end

  def billing_page_url
    "#{ENV.fetch('FRONTEND_URL', '')}/app/accounts/#{Current.account.id}/settings/billing"
  end
end
