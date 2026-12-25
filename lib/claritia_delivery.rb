# Sends an email through Claritia, our own email service, over its API. ApplicationMailer picks it once
# CLARITIA_API_KEY is set, which docker/emails.sh does (docs/magpiereply.md, Email).
#
# The address emails come from belongs to the Claritia workspace, so only the sender's name is taken from the email.
class ClaritiaDelivery
  class Error < StandardError; end

  API = 'https://app.tryclaritia.com'.freeze
  TIMEOUT_SECONDS = 20
  # The name these emails are kept under in Claritia's logs.
  LOG_NAME = 'magpiereply'.freeze
  SUBJECT_LIMIT = 255
  SENDER_NAME_LIMIT = 100

  def self.enabled?
    api_key.present?
  end

  def self.api_key
    GlobalConfigService.load('CLARITIA_API_KEY', nil)
  end

  # Mail makes a delivery method with its settings. This one has none.
  def initialize(_settings); end

  # One call for everyone the email goes to. Each person gets their own copy.
  def deliver!(mail)
    content = content_of(mail)
    results = send_batch(mail.destinations.map { |address| content.merge(to: address, idempotency_key: SecureRandom.uuid) })
    failures = results.filter_map { |result| result.dig('error', 'message') }
    # Raising runs the job again, for everyone. So that only happens when nobody's copy was taken.
    raise Error, failures.first if failures.any? && failures.size == results.size

    failures.each { |failure| Rails.logger.error("Claritia refused one copy of an email: #{failure}") }
  end

  private

  def send_batch(emails)
    response = HTTParty.post(
      "#{ENV.fetch('CLARITIA_API', API)}/api/v1/emails/send-batch",
      headers: { 'Authorization' => "Bearer #{self.class.api_key}", 'Content-Type' => 'application/json' },
      body: { emails: emails }.to_json,
      timeout: TIMEOUT_SECONDS
    )
    raise Error, "Claritia answered #{response.code}: #{response.body.to_s.truncate(300)}" unless response.success?

    response.parsed_response['data']
  end

  def content_of(mail)
    text = text_of(mail)
    {
      email: LOG_NAME,
      from_name: mail[:from].addrs.first.display_name&.truncate(SENDER_NAME_LIMIT),
      reply_to: mail.reply_to&.first,
      subject: mail.subject.truncate(SUBJECT_LIMIT),
      html: html_of(mail) || plain_html(text),
      text: text,
      attachments: attachments_of(mail).presence
    }.compact
  end

  def html_of(mail)
    return mail.html_part.decoded if mail.html_part

    mail.decoded if mail.mime_type == 'text/html'
  end

  def text_of(mail)
    return mail.text_part.decoded if mail.text_part

    mail.decoded if mail.mime_type == 'text/plain'
  end

  # Claritia needs HTML in every email, so one written as plain text keeps its line breaks this way.
  def plain_html(text)
    %(<div style="white-space:pre-wrap;font:15px/1.5 sans-serif">#{ERB::Util.html_escape(text)}</div>)
  end

  def attachments_of(mail)
    mail.attachments.map do |file|
      { filename: file.filename, content: Base64.strict_encode64(file.decoded), content_type: file.mime_type }
    end
  end
end
