require 'rails_helper'

RSpec.describe 'AI Agent content API', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent_user) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:source) { { id: 4, title: 'Returns', use_for_magpie: true } }

  def call(method, path, user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  [[:post, '/snippets'], [:put, '/snippets/4'], [:patch, '/sources/4'], [:put, '/portals/help'],
   [:get, '/gaps'], [:post, '/gaps/2/dismiss']].each do |method, path|
    it "refuses #{method.upcase} #{path} for agents who are not administrators" do
      call(method, path, user: agent_user, params: { title: 'a', body: 'b', use_for_magpie: true })
      expect(response).to have_http_status(:unauthorized)
    end
  end

  it 'adds a snippet and closes the gap it answers' do
    stub = stub_request(:post, "#{internal}/snippets")
           .with(body: { title: 'Returns', body: '30 days', gap_id: 9 }.to_json)
           .to_return(status: 201, headers: json, body: { source: source }.to_json)
    call(:post, '/snippets', params: { title: 'Returns', body: '30 days', gap_id: 9, extra: 'x' })
    expect(response).to have_http_status(:created)
    expect(response.parsed_body).to eq('source' => source.deep_stringify_keys)
    expect(stub).to have_been_requested
  end

  it 'adds a snippet without a gap' do
    stub = stub_request(:post, "#{internal}/snippets")
           .with(body: { title: 'Returns', body: '30 days', gap_id: nil }.to_json)
           .to_return(status: 201, headers: json, body: { source: source }.to_json)
    call(:post, '/snippets', params: { title: 'Returns', body: '30 days' })
    expect(stub).to have_been_requested
  end

  it 'passes the snippet limit through as a conflict' do
    stub_request(:post, "#{internal}/snippets")
      .to_return(status: 409, headers: json, body: { error: 'You can keep 50 snippets.' }.to_json)
    call(:post, '/snippets', params: { title: 'Returns', body: '30 days' })
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body).to eq('error' => 'You can keep 50 snippets.')
  end

  it 'passes a rejected snippet through as unprocessable' do
    stub_request(:post, "#{internal}/snippets")
      .to_return(status: 422, headers: json, body: { error: 'Add a title and some text.' }.to_json)
    call(:post, '/snippets', params: { title: '', body: '' })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body).to eq('error' => 'Add a title and some text.')
  end

  it 'updates a snippet' do
    stub = stub_request(:put, "#{internal}/snippets/4")
           .with(body: { title: 'New', body: 'Text' }.to_json)
           .to_return(status: 200, headers: json, body: { source: source }.to_json)
    call(:put, '/snippets/4', params: { title: 'New', body: 'Text', gap_id: 3 })
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq('source' => source.deep_stringify_keys)
    expect(stub).to have_been_requested
  end

  it 'switches a source on or off for Magpie' do
    stub = stub_request(:patch, "#{internal}/sources/4")
           .with(body: { use_for_magpie: false }.to_json)
           .to_return(status: 200, headers: json, body: { source: source.merge(use_for_magpie: false) }.to_json)
    call(:patch, '/sources/4', params: { use_for_magpie: 'false' })
    expect(response.parsed_body.dig('source', 'use_for_magpie')).to be(false)
    expect(stub).to have_been_requested
  end

  it 'switches a help center portal on or off for Magpie' do
    stub = stub_request(:put, "#{internal}/portals/help")
           .with(body: { use_for_magpie: true }.to_json)
           .to_return(status: 200, headers: json, body: { portals: [{ slug: 'help' }] }.to_json)
    call(:put, '/portals/help', params: { use_for_magpie: true })
    expect(response.parsed_body).to eq('portals' => [{ 'slug' => 'help' }])
    expect(stub).to have_been_requested
  end

  it 'answers 404 when the source is gone' do
    stub_request(:patch, "#{internal}/sources/4").to_return(status: 404, headers: json, body: { error: 'not found' }.to_json)
    call(:patch, '/sources/4', params: { use_for_magpie: true })
    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'lists knowledge gaps' do
    gaps = [{ id: 2, conversation_id: 7, question: 'Refunds?', answer: 'Not sure', created_at: 'now' }]
    stub_request(:get, "#{internal}/gaps").to_return(status: 200, headers: json, body: { gaps: gaps }.to_json)
    call(:get, '/gaps')
    expect(response.parsed_body).to eq('gaps' => gaps.map(&:deep_stringify_keys))
  end

  it 'dismisses a knowledge gap' do
    stub = stub_request(:post, "#{internal}/gaps/2/dismiss").to_return(status: 204)
    call(:post, '/gaps/2/dismiss')
    expect(response).to have_http_status(:no_content)
    expect(stub).to have_been_requested
  end
end
