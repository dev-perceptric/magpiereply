# Text length the way the agent service and the browser count it: in UTF-16 units, where an emoji is two.
module Magpie::TextUnits
  ENCODING = Encoding::UTF_16LE
  BYTES_PER_UNIT = 2

  def self.count(text)
    text.encode(ENCODING).bytesize / BYTES_PER_UNIT
  end

  # Cuts to a limit without leaving half an emoji at the end.
  def self.cut(text, max)
    text.encode(ENCODING).byteslice(0, max * BYTES_PER_UNIT).scrub(''.encode(ENCODING)).encode(Encoding::UTF_8)
  end
end
