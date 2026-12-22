require 'rails_helper'

RSpec.describe 'AI Agent Train API', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent_user) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent/train" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/train" }
  let(:basics) { { name: 'Pip', tone: 'warm', length: 'short' } }

  # Every publish and rollback reads the live guidance to make its labels; examples that care stub their own.
  before do
    stub_request(:get, "#{internal}/guidance").to_return(status: 200, headers: json, body: { live: { value: { items: [] } } }.to_json)
  end

  def call(method, path, user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  [[:get, ''], [:get, '/basics'], [:put, '/basics'], [:post, '/publish']].each do |method, path|
    it "refuses #{method.upcase} #{path} for agents who are not administrators" do
      call(method, path, user: agent_user, params: { value: basics })
      expect(response).to have_http_status(:unauthorized)
    end
  end

  it 'lists which sections have unpublished changes' do
    stub_request(:get, internal).to_return(status: 200, headers: json, body: { unpublished: ['basics'] }.to_json)
    call(:get, '')
    expect(response.parsed_body).to eq('unpublished' => ['basics'])
  end

  it 'passes the draft and live copies of a section through' do
    body = { draft: { value: basics, updated_at: 'a' }, live: { value: basics, updated_at: 'b' }, unpublished: false }
    stub_request(:get, "#{internal}/basics").to_return(status: 200, headers: json, body: body.to_json)
    call(:get, '/basics')
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end

  it 'saves a section with only the known fields' do
    stub = stub_request(:put, "#{internal}/basics")
           .with(body: { value: basics, updated_at: nil }.to_json)
           .to_return(status: 200, headers: json, body: { draft: {}, live: {}, unpublished: true }.to_json)
    call(:put, '/basics', params: { value: basics.merge(extra: 'x'), updated_at: nil })
    expect(response).to have_http_status(:ok)
    expect(stub).to have_been_requested
  end

  it 'keeps nested procedure steps' do
    step = { id: 's1', kind: 'if', text: 'Is it paid?', then: { id: 't', kind: 'say', text: 'Yes' }, otherwise: { id: 'o', kind: 'end' } }
    value = { items: [{ id: 'p', title: 'Refund', when: 'Asked', enabled: true, inbox_ids: [1], steps: [step] }] }
    stub = stub_request(:put, "#{internal}/procedures")
           .with(body: { value: value, updated_at: 'v1' }.to_json)
           .to_return(status: 200, headers: json, body: {}.to_json)
    call(:put, '/procedures', params: { value: value, updated_at: 'v1' })
    expect(stub).to have_been_requested
  end

  describe 'policy fields and new sections' do
    def expect_saved(section, value)
      stub = stub_request(:put, "#{internal}/#{section}")
             .with(body: { value: value, updated_at: 'v1' }.to_json)
             .to_return(status: 200, headers: json, body: {}.to_json)
      call(:put, "/#{section}", params: { value: value.merge(extra: 'x'), updated_at: 'v1' })
      expect(response).to have_http_status(:ok)
      expect(stub).to have_been_requested
    end

    it 'keeps the policy fields on guidance items' do
      item = { id: 'g1', category: 'tone', title: 'Refunds', text: 'Offer a refund.', enabled: true, when: 'Asked about refunds',
               weight: 'high', priority: 3, raise_effort: true, review_tools: true, labels: ['billing'], links: [{ kind: 'needs', target: 'g2' }],
               observation_ids: ['o1'], saved_reply_ids: ['r1'] }
      expect_saved('guidance', { items: [item] })
    end

    it 'keeps observations' do
      expect_saved('observations', { items: [{ id: 'o1', title: 'Refund ask', condition: 'Wants money back', enabled: true }] })
    end

    it 'keeps saved replies' do
      expect_saved('saved_replies', { items: [{ id: 'r1', text: 'Sure, I can help.', enabled: true, observation_ids: ['o1'] }] })
    end

    it 'keeps the agent settings' do
      expect_saved('agent', { persona: 'Warm and brief.', company_summary: 'We sell kettles.', effort: 'high', max_steps: 8,
                              moderation: 'on', message_review: true, tool_review: true })
    end

    it 'keeps the consequential tools' do
      expect_saved('tools', { consequential: ['propose_refund'] })
    end

    it 'keeps an empty consequential list, so clearing every tool is saved' do
      expect_saved('tools', { consequential: [] })
    end

    it 'keeps the glossary' do
      expect_saved('glossary', { items: [{ id: 't1', term: 'RMA', meaning: 'Return authorization', enabled: true, synonyms: ['return'] }] })
    end
  end

  it 'answers 404 for an unknown section without calling the agent' do
    call(:get, '/skills')
    expect(response).to have_http_status(:not_found)
    call(:put, '/skills', params: { value: {} })
    expect(response).to have_http_status(:not_found)
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end

  it 'passes the agent 409 through' do
    stub_request(:put, %r{/train/basics}).to_return(status: 409, headers: json,
                                                    body: { error: 'Someone else changed this. Reload to see their changes.' }.to_json)
    call(:put, '/basics', params: { value: { name: 'A' } })
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('Someone else changed this. Reload to see their changes.')
  end

  it "shows the agent's 503 reason when the procedures can't be checked" do
    message = "We couldn't check your procedures. Try again in a moment."
    stub_request(:get, "#{internal}/procedures").to_return(status: 503, headers: json, body: { error: message }.to_json)
    call(:get, '/procedures')
    expect(response).to have_http_status(:service_unavailable)
    expect(response.parsed_body['error']).to eq(message)
  end

  it "shows the agent's 422 reason" do
    stub_request(:put, %r{/train/basics}).to_return(status: 422, headers: json, body: { error: 'Name is too long.' }.to_json)
    call(:put, '/basics', params: { value: { name: 'A' } })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('Name is too long.')
  end

  it 'publishes every section' do
    stub = stub_request(:post, "#{internal}/publish").with(body: { by: admin.available_name }.to_json)
                                                     .to_return(status: 200, headers: json, body: { published: ['basics'], unpublished: [] }.to_json)
    call(:post, '/publish')
    expect(stub).to have_been_requested
    expect(response.parsed_body).to eq('published' => ['basics'], 'unpublished' => [])
  end

  describe 'customer data' do
    let(:customer_internal) { "#{internal}/customer_data" }

    before do
      create(:custom_attribute_definition, account: account, attribute_model: 'contact_attribute', attribute_key: 'plan',
                                           attribute_display_name: 'Plan')
      create(:custom_attribute_definition, account: account, attribute_model: 'conversation_attribute', attribute_key: 'order',
                                           attribute_display_name: 'Order')
    end

    it 'adds the account contact attributes to customer_data' do
      stub_request(:get, customer_internal).to_return(status: 200, headers: json,
                                                      body: { draft: {}, live: {}, unpublished: false, fields: [] }.to_json)
      call(:get, '/customer_data')
      expect(response.parsed_body['custom_fields']).to match(
        [a_hash_including('key' => 'custom:plan', 'label' => 'Plan', 'description' => nil, 'object' => 'people', 'locked' => false)]
      )
    end

    it 'sends what each custom field means on save' do
      value = { enabled: ['name', 'custom:plan', 'custom:gone'] }
      fields = { 'custom:plan' => { label: 'Plan', description: '', type: 'number' } }
      stub = stub_request(:put, customer_internal)
             .with(body: { value: value.merge(fields: fields), updated_at: 'v1' }.to_json)
             .to_return(status: 200, headers: json, body: {}.to_json)
      call(:put, '/customer_data', params: { value: value, updated_at: 'v1' })
      expect(stub).to have_been_requested
    end

    it 'previews what Magpie sees for a contact of this account' do
      contact = create(:contact, account: account)
      stub = stub_request(:post, "#{customer_internal}/preview").with(body: { contact_id: contact.id, use_draft: true }.to_json)
                                                                .to_return(status: 200, headers: json, body: { facts: [] }.to_json)
      call(:post, '/customer_data/preview', params: { contact_id: contact.id, use_draft: true })
      expect(stub).to have_been_requested
      expect(response.parsed_body).to eq('facts' => [])
    end

    it 'refuses a contact from another account' do
      call(:post, '/customer_data/preview', params: { contact_id: create(:contact).id })
      expect(response).to have_http_status(:not_found)
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end

    it "passes the agent's missing-contact sentence through as a 404" do
      contact = create(:contact, account: account)
      stub_request(:post, "#{customer_internal}/preview").to_return(status: 404, headers: json,
                                                                    body: { error: "We couldn't find that contact." }.to_json)
      call(:post, '/customer_data/preview', params: { contact_id: contact.id, use_draft: false })
      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body['error']).to eq("We couldn't find that contact.")
    end

    it 'refuses the preview for agents who are not administrators' do
      call(:post, '/customer_data/preview', user: agent_user, params: { contact_id: 1 })
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'teams' do
    let(:empty_section) { { draft: {}, live: {}, unpublished: false }.to_json }

    before do
      create(:team, account: account, name: 'Support')
      create(:team, account: account, name: 'Billing')
      create(:team)
    end

    it 'adds the account teams to escalation, ordered by name' do
      stub_request(:get, "#{internal}/escalation").to_return(status: 200, body: empty_section, headers: json)
      call(:get, '/escalation')
      expect(response.parsed_body['teams']).to eq(account.teams.order(:name).map { |team| { 'id' => team.id, 'name' => team.name } })
      expect(response.parsed_body['teams'].pluck('name')).to eq(%w[billing support])
    end

    it 'adds the team names to procedures' do
      stub_request(:get, "#{internal}/procedures").to_return(status: 200, body: empty_section, headers: json)
      call(:get, '/procedures')
      expect(response.parsed_body['teams']).to eq(%w[billing support])
    end

    it 'adds no teams to other sections' do
      stub_request(:get, "#{internal}/basics").to_return(status: 200, body: empty_section, headers: json)
      call(:get, '/basics')
      expect(response.parsed_body).not_to have_key('teams')
    end
  end

  describe 'publishing attributes' do
    let(:urgency) { { key: 'urgency', name: 'Urgency', description: '', enabled: true, values: [{ name: 'Low' }, { name: 'High' }] } }

    def publish(published)
      stub_request(:post, "#{internal}/publish").to_return(status: 200, headers: json, body: { published: published, unpublished: [] }.to_json)
      stub_request(:get, "#{internal}/attributes").to_return(status: 200, headers: json,
                                                             body: { live: { value: { items: [urgency] } } }.to_json)
      call(:post, '/publish')
    end

    it 'syncs the sidebar attributes after a publish that changed attributes' do
      publish(['attributes'])
      expect(response).to have_http_status(:ok)
      expect(account.custom_attribute_definitions.find_by(attribute_key: 'magpie_urgency')&.attribute_values).to eq(%w[Low High])
    end

    it 'leaves the sidebar alone when attributes were not published' do
      publish(['basics'])
      expect(account.custom_attribute_definitions.exists?(attribute_key: 'magpie_urgency')).to be(false)
    end
  end

  describe 'publishing labels' do
    let(:vip) { { enabled: true, labels: ['vip'] } }

    def publish(published)
      stub_request(:post, "#{internal}/publish").to_return(status: 200, headers: json, body: { published: published, unpublished: [] }.to_json)
      stub_request(:get, "#{internal}/guidance").to_return(status: 200, headers: json, body: { live: { value: { items: [vip] } } }.to_json)
      call(:post, '/publish')
    end

    it 'creates the labels of live guidance after a publish that changed guidance' do
      publish(['guidance'])
      expect(account.labels.pluck(:title)).to contain_exactly('needs-human', 'vip')
    end

    it 'creates the labels of live guidance on every publish, so teams that published guidance earlier see them too' do
      publish(['basics'])
      expect(account.labels.pluck(:title)).to contain_exactly('needs-human', 'vip')
    end

    it 'still succeeds and reports the account when making labels fails' do
      allow(Magpie::LabelDefinitions).to receive(:new).and_raise(ActiveRecord::StatementInvalid, 'boom')
      tracker = instance_double(ChatwootExceptionTracker, capture_exception: true)
      allow(ChatwootExceptionTracker).to receive(:new).and_return(tracker)
      allow(Rails.logger).to receive(:error)
      publish(['basics'])
      expect(response).to have_http_status(:ok)
      expect(ChatwootExceptionTracker).to have_received(:new).with(an_instance_of(ActiveRecord::StatementInvalid), account: account)
      expect(Rails.logger).to have_received(:error).with(/account #{account.id}/)
    end

    it 'still succeeds when the guidance request fails' do
      stub_request(:post, "#{internal}/publish").to_return(status: 200, headers: json, body: { published: ['guidance'], unpublished: [] }.to_json)
      stub_request(:get, "#{internal}/guidance").to_return(status: 500, headers: json, body: '{}')
      call(:post, '/publish')
      expect(response).to have_http_status(:ok)
      expect(account.labels.pluck(:title)).to eq(['needs-human'])
    end

    it 'creates the labels of live guidance after any rollback' do
      stub_request(:post, "#{internal}/releases/1/rollback").to_return(status: 200, headers: json,
                                                                       body: { release: { number: 1, sections: ['basics'] } }.to_json)
      stub_request(:get, "#{internal}/guidance").to_return(status: 200, headers: json, body: { live: { value: { items: [vip] } } }.to_json)
      with_modified_env(**env) do
        post "/api/v1/accounts/#{account.id}/ai_agent/releases/1/rollback", headers: admin.create_new_auth_token, as: :json
      end
      expect(account.labels.pluck(:title)).to contain_exactly('needs-human', 'vip')
    end
  end
end
