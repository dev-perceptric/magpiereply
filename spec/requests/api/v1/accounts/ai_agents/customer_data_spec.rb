require 'rails_helper'

RSpec.describe 'AI Agent customer data', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:path) { "/api/v1/accounts/#{account.id}/ai_agent/train/customer_data" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/train/customer_data" }
  let!(:plan) do
    create(:custom_attribute_definition, account: account, attribute_model: 'contact_attribute', attribute_key: 'plan',
                                         attribute_display_name: 'Plan', attribute_display_type: 'list',
                                         attribute_description: "The customer's billing plan: Free, Pro or Enterprise", widget_locked: true)
  end

  before do
    create(:custom_attribute_definition, account: account, attribute_model: 'company_attribute', attribute_key: 'tier',
                                         attribute_display_name: 'Account tier', attribute_display_type: 'text',
                                         attribute_description: 'Strategic, Growth or Self-serve')
  end

  def call(method, params: nil)
    with_modified_env(**env) do
      public_send(method, path, params: params, headers: admin.create_new_auth_token, as: :json)
    end
  end

  def stub_section
    stub_request(:get, internal).to_return(status: 200, body: { draft: { value: {} }, live: { value: {} } }.to_json, headers: json)
  end

  describe 'GET' do
    it 'lists custom fields with their type, object and lock' do
      stub_section
      call(:get)

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body['custom_fields']).to eq([
                                                            { 'id' => plan.id, 'key' => 'custom:plan', 'label' => 'Plan',
                                                              'description' => "The customer's billing plan: Free, Pro or Enterprise",
                                                              'type' => 'list', 'object' => 'people', 'locked' => true }
                                                          ])
      expect(response.parsed_body['companies_enabled']).to be(false)
    end

    it 'lists company fields too when companies are on' do
      account.enable_features!('companies')
      stub_section
      call(:get)

      expect(response.parsed_body['custom_fields'].pluck('key')).to eq(['company:custom:tier', 'custom:plan'])
      expect(response.parsed_body['custom_fields'].first).to include('object' => 'company', 'locked' => false)
      expect(response.parsed_body['companies_enabled']).to be(true)
    end
  end

  describe 'PUT' do
    it 'stores label, description and type for the enabled custom fields' do
      account.enable_features!('companies')
      update = stub_request(:put, internal).to_return(status: 200, body: {}.to_json, headers: json)
      call(:put, params: { value: { enabled: ['name', 'custom:plan', 'company:custom:tier'] }, updated_at: nil })

      expect(response).to have_http_status(:ok)
      expect(update.with do |request|
        JSON.parse(request.body)['value'] == {
          'enabled' => ['name', 'custom:plan', 'company:custom:tier'],
          'fields' => {
            'company:custom:tier' => { 'label' => 'Account tier', 'description' => 'Strategic, Growth or Self-serve', 'type' => 'text' },
            'custom:plan' => { 'label' => 'Plan', 'description' => "The customer's billing plan: Free, Pro or Enterprise", 'type' => 'list' }
          }
        }
      end).to have_been_made
    end

    it 'leaves out a deleted definition and cuts long text to what the agent accepts' do
      plan.update!(attribute_display_name: 'P' * 80, attribute_description: 'd' * 300)
      update = stub_request(:put, internal).to_return(status: 200, body: {}.to_json, headers: json)
      call(:put, params: { value: { enabled: ['custom:plan', 'custom:gone'] }, updated_at: nil })

      expect(update.with do |request|
        JSON.parse(request.body).dig('value', 'fields') == { 'custom:plan' => { 'label' => 'P' * 60, 'description' => 'd' * 200, 'type' => 'list' } }
      end).to have_been_made
    end
  end
end
