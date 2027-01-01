# What an AI app can reach on behalf of the person who connected it.
class Magpie::McpConnection
  # The connection a token belongs to, or nil if the token can't be used.
  def self.find(token)
    access_token = Doorkeeper::AccessToken.by_token(token)
    return if access_token.nil?

    # Doorkeeper's own token check does this too: using a new token ends the refresh token it was traded for.
    access_token.revoke_previous_refresh_token!
    new(access_token) if usable?(access_token)
  end

  # Doorkeeper doesn't check the resource, or whether the AI app is still allowed, when a token is used.
  def self.usable?(access_token)
    access_token.accessible? &&
      access_token.resource.present? && access_token.resource == Magpie::McpOauth.resource &&
      !Doorkeeper::OAuth::ClientIdMetadataDocument.orphaned?(access_token.application)
  end
  private_class_method :usable?

  # The accounts a person administers, without the ones their own API token can't use: suspended accounts,
  # and accounts that require MFA while the person has none (see MfaEnforcementGuard).
  def self.accounts_for(user)
    accounts = user.accounts.active.merge(AccountUser.administrator)
    return accounts if !Chatwoot.mfa_enabled? || user.mfa_enabled? || user.provider == 'saml'

    requires_mfa = Account.arel_table[:settings].contains({ enforce_mfa: true })
    accounts.where.not(id: accounts.where(requires_mfa))
  end

  def initialize(access_token)
    @access_token = access_token
  end

  def user
    @user ||= User.find(@access_token.resource_owner_id)
  end

  def client_name
    Magpie::McpOauth.client_name(@access_token.application)
  end

  def scopes
    @access_token.scopes.to_a
  end

  def allows?(scope)
    scopes.include?(scope)
  end

  # Raises ActiveRecord::RecordNotFound for an account the person can't manage.
  def account(id)
    self.class.accounts_for(user).find(id)
  end
end
