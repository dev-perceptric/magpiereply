json.partial! 'api/v1/models/account', formats: [:json], resource: @account
json.latest_chatwoot_version @latest_chatwoot_version
json.partial! 'enterprise/api/v1/accounts/partials/account', account: @account if ChatwootApp.enterprise?
if Magpie::Billing.enabled? && @account.billing.present?
  json.billing do
    json.state @account.billing.state
    json.trial_ends_at @account.billing.trial_ends_at&.to_i
  end
end
