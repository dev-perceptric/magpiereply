require 'rails_helper'

RSpec.describe Magpie::AttributeDefinitions do
  let(:account) { create(:account) }
  let(:urgency) do
    { 'key' => 'urgency', 'name' => 'Urgency', 'description' => 'How soon the customer needs help', 'enabled' => true,
      'values' => %w[Low Normal High Urgent].map { |name| { 'name' => name, 'description' => '' } } }
  end

  it 'creates a list attribute for each enabled item' do
    described_class.new(account).sync([urgency, urgency.merge('key' => 'spam', 'enabled' => false)])
    definition = account.custom_attribute_definitions.find_by!(attribute_key: 'magpie_urgency')
    expect(definition).to have_attributes(attribute_display_name: 'Urgency (Magpie)', attribute_display_type: 'list',
                                          attribute_model: 'conversation_attribute', attribute_description: 'How soon the customer needs help',
                                          attribute_values: %w[Low Normal High Urgent])
    expect(account.custom_attribute_definitions.exists?(attribute_key: 'magpie_spam')).to be(false)
  end

  it 'updates the values of an existing one' do
    described_class.new(account).sync([urgency])
    described_class.new(account).sync([urgency.merge('values' => [{ 'name' => 'Low' }, { 'name' => 'High' }])])
    expect(account.custom_attribute_definitions.where(attribute_key: 'magpie_urgency').count).to eq(1)
    expect(account.custom_attribute_definitions.find_by!(attribute_key: 'magpie_urgency').attribute_values).to eq(%w[Low High])
  end

  it 'keeps the definition of an item that was switched off' do
    described_class.new(account).sync([urgency])
    described_class.new(account).sync([urgency.merge('enabled' => false)])
    expect(account.custom_attribute_definitions.exists?(attribute_key: 'magpie_urgency')).to be(true)
  end
end
