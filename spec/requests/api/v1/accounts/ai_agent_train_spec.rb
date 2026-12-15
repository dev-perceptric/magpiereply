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

  it "shows the agent's 422 reason" do
    stub_request(:put, %r{/train/basics}).to_return(status: 422, headers: json, body: { error: 'Name is too long.' }.to_json)
    call(:put, '/basics', params: { value: { name: 'A' } })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('Name is too long.')
  end

  it 'publishes every section' do
    stub = stub_request(:post, "#{internal}/publish").to_return(status: 200, headers: json, body: { published: ['basics'], unpublished: [] }.to_json)
    call(:post, '/publish')
    expect(stub).to have_been_requested
    expect(response.parsed_body).to eq('published' => ['basics'], 'unpublished' => [])
  end
end
