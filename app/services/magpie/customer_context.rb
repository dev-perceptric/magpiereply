# What the team saved about a customer and their chat, as lines Magpie reads next to it.
class Magpie::CustomerContext
  MAX_CHARACTERS = 4_000
  ATTRIBUTE_MODELS = %w[contact_attribute conversation_attribute].freeze

  pattr_initialize [:conversation!]

  # Only the attributes the team defined, under the names it sees.
  def text
    definitions = conversation.account.custom_attribute_definitions.where(attribute_model: ATTRIBUTE_MODELS).order(:id)
    lines = definitions.filter_map { |definition| line(definition) }
    lines.pop while lines.sum { |line| line.length + 1 } > MAX_CHARACTERS
    lines.join("\n").presence
  end

  private

  def line(definition)
    owner = definition.attribute_model == 'contact_attribute' ? conversation.contact : conversation
    value = owner.custom_attributes[definition.attribute_key]
    "#{definition.attribute_display_name}: #{value}" unless value.nil? || value == ''
  end
end
