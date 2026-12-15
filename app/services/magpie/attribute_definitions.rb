# Makes Magpie's attributes show in the inbox sidebar as list-type conversation custom attributes.
class Magpie::AttributeDefinitions
  def initialize(account)
    @account = account
  end

  # Disabled or removed items keep their definition, so values Magpie already wrote stay readable.
  def sync(items)
    Array(items).each { |item| sync_item(item) if item['enabled'] }
  end

  private

  def sync_item(item)
    definition = @account.custom_attribute_definitions.find_or_initialize_by(
      attribute_key: "magpie_#{item['key']}", attribute_model: 'conversation_attribute'
    )
    definition.update!(
      attribute_display_name: "#{item['name']} (Magpie)",
      attribute_description: item['description'],
      attribute_display_type: 'list',
      attribute_values: Array(item['values']).pluck('name')
    )
  end
end
