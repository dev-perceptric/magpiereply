# Claritia's news about emails that didn't arrive. Someone who hasn't confirmed their account yet is marked, so the
# Agents page can say their invite didn't arrive.
class Webhooks::ClaritiaController < ActionController::API
  UNDELIVERED_EVENTS = %w[email.bounced email.suppressed email.failed].freeze
  # The header is t=<seconds>,v1=<hex HMAC of "<t>.<body>">.
  SIGNATURE = /\At=(\d+),v1=(\h{64})\z/
  TOLERANCE = 5.minutes

  before_action :verify_signature!

  def events
    event = JSON.parse(request.raw_post)
    mark_undelivered(event) if UNDELIVERED_EVENTS.include?(event['type'])
    head :ok
  end

  private

  def mark_undelivered(event)
    user = User.from_email(event.dig('data', 'to'))
    return if user.nil? || user.confirmed?

    user.update!(custom_attributes: user.custom_attributes.merge('email_problem' => event['type'].delete_prefix('email.')))
  end

  def verify_signature!
    secret = GlobalConfigService.load('CLARITIA_WEBHOOK_SECRET', nil)
    timestamp, signature = request.headers['Claritia-Signature'].to_s.match(SIGNATURE)&.captures
    return head :unauthorized if secret.blank? || timestamp.nil? || (Time.current.to_i - timestamp.to_i).abs > TOLERANCE.to_i

    expected = OpenSSL::HMAC.hexdigest('SHA256', secret, "#{timestamp}.#{request.raw_post}")
    head :unauthorized unless ActiveSupport::SecurityUtils.secure_compare(expected, signature)
  end
end
