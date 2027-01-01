# An AI app gets a new token about every hour, so the ones that can't be used any more are deleted, 1,000 at a time.
# An expired token stays while its refresh token works, because deleting it would sign the person out of the app.
class Magpie::RemoveStaleOauthRecordsJob < ApplicationJob
  # A used code is kept for a while, so that using it again still ends the connection it made.
  REVOKED_KEPT_FOR = 30.days

  queue_as :purgable

  def perform
    tokens = Doorkeeper::AccessToken
    codes = Doorkeeper::AccessGrant

    [tokens, codes].each { |model| cleaner(model.where(revoked_at: ..REVOKED_KEPT_FOR.ago)).clean_revoked }
    cleaner(tokens.where(revoked_at: nil, refresh_token: nil)).clean_expired(Doorkeeper.config.access_token_expires_in)
    cleaner(codes.where(revoked_at: nil)).clean_expired(Doorkeeper.config.authorization_code_expires_in)
  end

  private

  def cleaner(records)
    Doorkeeper::StaleRecordsCleaner.new(records)
  end
end
