# Reads a customer's picture or voice note from the app's own storage, for the agent service. The type comes from the
# file itself, never from its name. Answers nil for anything Magpie can't read.
class Magpie::AttachmentReader
  PICTURE_TYPES = %w[image/jpeg image/png image/gif image/webp].freeze
  # Phones send voice notes as MP4 video without a picture, and browsers record WebM.
  AUDIO_TYPES = %r{\Aaudio/|\Avideo/(mp4|webm|ogg)\z|\Aapplication/ogg\z}
  MAX_PICTURE_BYTES = 20.megabytes
  # About 5 minutes of plain WAV. Voice notes from phones and browsers are far smaller.
  MAX_AUDIO_BYTES = 10.megabytes
  # The longest side every Claude model reads without shrinking the picture itself.
  MAX_SIDE = 1568

  Content = Struct.new(:data, :type)

  def initialize(attachment)
    @attachment = attachment
    @file = attachment.file
  end

  def perform
    return unless @file.attached?
    return voice_note if @attachment.audio?

    picture if @attachment.image?
  end

  private

  def voice_note
    return if @file.byte_size > MAX_AUDIO_BYTES

    @file.blob.open do |io|
      type = Marcel::MimeType.for(io)
      Content.new(io.tap(&:rewind).read, type) if type.match?(AUDIO_TYPES)
    end
  end

  def picture
    return if @file.byte_size > MAX_PICTURE_BYTES
    return unless @file.blob.open { |io| PICTURE_TYPES.include?(Marcel::MimeType.for(io)) }

    variant = @file.variant(resize_to_limit: [MAX_SIDE, MAX_SIDE], format: :jpeg).processed
    variant.image.blob.open { |io| Content.new(io.read, 'image/jpeg') }
  rescue StandardError => e
    # A broken picture fails in whichever image library is set up. The customer still gets a person.
    Rails.logger.warn "Magpie couldn't open picture #{@attachment.id}: #{e.class} #{e.message}"
    nil
  end
end
