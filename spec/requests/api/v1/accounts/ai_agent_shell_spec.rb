require 'rails_helper'

RSpec.describe 'AI Agent shell API', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account, display_name: 'Priya Shah', email: 'priya@example.com') }
  let(:agent_user) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:release) do
    { number: 2, note: 'Softer tone', sections: ['basics'], by: 'Priya Shah', rolled_back_from: nil, created_at: '2026-12-19T10:00:00Z' }
  end
  let(:steps) { { channel_on: true, content: true, tone: false, preview: false } }

  # Every publish and rollback reads the live guidance to make its labels.
  before do
    stub_request(:get, "#{internal}/train/guidance").to_return(status: 200, headers: json, body: { live: { value: { items: [] } } }.to_json)
  end

  def call(method, path, user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  [[:post, '/train/publish'], [:get, '/releases'], [:post, '/releases/1/rollback'], [:get, '/stats/guidance'],
   [:get, '/setup'], [:get, '/deploy']].each do |method, path|
    it "refuses #{method.upcase} #{path} for agents who are not administrators" do
      call(method, path, user: agent_user)
      expect(response).to have_http_status(:unauthorized)
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end
  end

  it "publish passes the note and the admin's name" do
    body = { published: ['basics'], unpublished: [], release: release }
    stub = stub_request(:post, "#{internal}/train/publish")
           .with(body: { note: 'Softer tone', by: 'Priya Shah' }.to_json)
           .to_return(status: 200, headers: json, body: body.to_json)
    call(:post, '/train/publish', params: { note: 'Softer tone' })
    expect(stub).to have_been_requested
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end

  it 'lists releases' do
    body = { releases: [release], live: 2 }
    stub_request(:get, "#{internal}/train/releases").to_return(status: 200, headers: json, body: body.to_json)
    call(:get, '/releases')
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end

  it 'rolls back and passes the admin name' do
    stub = stub_request(:post, "#{internal}/train/releases/1/rollback").with(body: { by: 'Priya Shah' }.to_json)
                                                                       .to_return(status: 200, headers: json, body: { release: release }.to_json)
    call(:post, '/releases/1/rollback')
    expect(stub).to have_been_requested
    expect(response.parsed_body).to eq('release' => release.deep_stringify_keys)
  end

  it 'syncs the sidebar attributes after a rollback that restored attributes' do
    urgency = { key: 'urgency', name: 'Urgency', description: '', enabled: true, values: [{ name: 'Low' }, { name: 'High' }] }
    stub_request(:post, "#{internal}/train/releases/1/rollback")
      .to_return(status: 200, headers: json, body: { release: release.merge(sections: ['attributes']) }.to_json)
    stub_request(:get, "#{internal}/train/attributes").to_return(status: 200, headers: json,
                                                                 body: { live: { value: { items: [urgency] } } }.to_json)
    call(:post, '/releases/1/rollback')
    expect(response).to have_http_status(:ok)
    expect(account.custom_attribute_definitions.find_by(attribute_key: 'magpie_urgency')&.attribute_values).to eq(%w[Low High])
  end

  it 'leaves the sidebar alone when a rollback did not restore attributes' do
    stub_request(:post, "#{internal}/train/releases/1/rollback")
      .to_return(status: 200, headers: json, body: { release: release }.to_json)
    call(:post, '/releases/1/rollback')
    expect(a_request(:get, "#{internal}/train/attributes")).not_to have_been_made
  end

  it 'shortens a very long admin name to the 100 characters the agent accepts' do
    admin.update!(display_name: 'P' * 130)
    stub = stub_request(:post, "#{internal}/train/publish").with(body: { by: 'P' * 100 }.to_json)
                                                           .to_return(status: 200, headers: json, body: { published: [] }.to_json)
    call(:post, '/train/publish')
    expect(stub).to have_been_requested
  end

  it 'rollback answers 404 with the sentence for a missing version' do
    stub_request(:post, "#{internal}/train/releases/9/rollback")
      .to_return(status: 404, headers: json, body: { error: "That version doesn't exist." }.to_json)
    call(:post, '/releases/9/rollback')
    expect(response).to have_http_status(:not_found)
    expect(response.parsed_body).to eq('error' => "That version doesn't exist.")
  end

  it 'passes the stats through' do
    body = { items: { 'G1' => { used: 3, solved: 2, handed_off: 1 } }, days: 28 }
    stub_request(:get, "#{internal}/stats/guidance").to_return(status: 200, headers: json, body: body.to_json)
    call(:get, '/stats/guidance')
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end

  it 'passes the tool stats through' do
    body = { items: { 'propose_refund' => { used: 4, solved: 3, handed_off: 1 } }, days: 28 }
    stub_request(:get, "#{internal}/stats/tool").to_return(status: 200, headers: json, body: body.to_json)
    call(:get, '/stats/tool')
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end

  it 'stats refuses an unknown kind without calling the agent' do
    call(:get, '/stats/skills')
    expect(response).to have_http_status(:not_found)
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end

  describe 'setup' do
    before { stub_request(:get, "#{internal}/setup").to_return(status: 200, headers: json, body: { steps: steps }.to_json) }

    it 'adds widget true after a website conversation' do
      inbox = create(:inbox, account: account, channel: create(:channel_widget, account: account))
      create(:conversation, account: account, inbox: inbox)
      call(:get, '/setup')
      expect(response.parsed_body).to eq('steps' => steps.stringify_keys, 'widget' => true, 'widget_seen' => [inbox.id])
    end

    it 'adds widget false without one' do
      email_inbox = create(:inbox, account: account, channel: create(:channel_email, account: account))
      create(:conversation, account: account, inbox: email_inbox)
      call(:get, '/setup')
      expect(response.parsed_body).to eq('steps' => steps.stringify_keys, 'widget' => false, 'widget_seen' => [])
    end

    it 'lists the website inboxes a visitor has loaded the chat from' do
      seen, = Array.new(2) { create(:inbox, account: account, channel: create(:channel_widget, account: account)) }
      other_account_inbox = create(:inbox, channel: create(:channel_widget))
      [seen, other_account_inbox].each { |inbox| create(:contact_inbox, inbox: inbox, contact: create(:contact, account: inbox.account)) }
      call(:get, '/setup')
      expect(response.parsed_body['widget_seen']).to eq([seen.id])
    end

    it 'answers 404 when the account has no team yet' do
      stub_request(:get, "#{internal}/setup").to_return(status: 404, headers: json, body: { error: 'not found' }.to_json)
      call(:get, '/setup')
      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body).to eq('error' => 'not found')
    end
  end

  describe 'deploy' do
    it 'passes the summary through' do
      body = { content: { websites: 1, files: 0, snippets: 2, imports: 0, articles: 0 }, guidance: 3, rules: 1, procedures: 0 }
      stub_request(:get, "#{internal}/deploy").to_return(status: 200, headers: json, body: body.to_json)
      call(:get, '/deploy')
      expect(response.parsed_body).to eq(body.deep_stringify_keys)
    end

    it 'answers 404 when the account has no team yet' do
      stub_request(:get, "#{internal}/deploy").to_return(status: 404, headers: json, body: { error: 'not found' }.to_json)
      call(:get, '/deploy')
      expect(response).to have_http_status(:not_found)
    end
  end
end
