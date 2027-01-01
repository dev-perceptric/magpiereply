# What an AI app can reach on behalf of the person who connected it.
class Magpie::McpConnection
  # The accounts a person administers, without the ones their own API token can't use: suspended accounts,
  # and accounts that require MFA while the person has none (see MfaEnforcementGuard).
  def self.accounts_for(user)
    accounts = user.accounts.active.merge(AccountUser.administrator)
    return accounts if !Chatwoot.mfa_enabled? || user.mfa_enabled? || user.provider == 'saml'

    requires_mfa = Account.arel_table[:settings].contains({ enforce_mfa: true })
    accounts.where.not(id: accounts.where(requires_mfa))
  end
end
