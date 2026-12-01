class Api::V1::Accounts::BaseController < Api::BaseController
  include SwitchLocale
  include EnsureCurrentAccountHelper
  include MfaEnforcementGuard
  before_action :current_account
  before_action :validate_token_api_access, if: :authenticate_by_access_token?
  before_action :check_account_mfa_enforcement, if: :authenticate_by_access_token?
  before_action :check_billing_lock
  around_action :switch_locale_using_account_locale

  private

  def validate_token_api_access
    return if Current.account.api_and_webhooks_enabled?

    render json: { error: 'API access is not enabled for this account' }, status: :forbidden
  end

  # A trial that ended without a plan closes the account's API to people and bots alike (docs/billing.md).
  def check_billing_lock
    return unless Current.account.billing_locked?

    render json: { error: I18n.t('magpie.billing.locked'), billing_locked: true }, status: :payment_required
  end
end
