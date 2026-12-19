# Keeps the sidebar attribute definitions in step with the live "attributes" section after it changes.
module AiAgentAttributeSync
  private

  def sync_attribute_definitions_if_changed(sections)
    return unless Array(sections).include?('attributes')

    live = train_client.train_section(Current.account.id, 'attributes')
    Magpie::AttributeDefinitions.new(Current.account).sync(live.dig('live', 'value', 'items'))
  end
end
