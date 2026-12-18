require 'rails_helper'

RSpec.describe 'Settings: AI agent content imports', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:path) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:agent_account_url) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:zendesk) { { id: 5, kind: 'zendesk', name: 'https://help.example.com', status: 'reading', error: nil, pages: 0, read_at: nil } }

  it 'creates a Zendesk import' do
    added = stub_request(:post, "#{agent_account_url}/sources").with(body: { kind: 'zendesk', url: 'https://help.example.com' }.to_json)
                                                               .to_return(status: 201, body: { source: zendesk }.to_json, headers: json)
    with_modified_env(**env) do
      post "#{path}/sources", params: { kind: 'zendesk', url: 'https://help.example.com' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:created)
    expect(response.parsed_body['source']).to include('id' => 5, 'kind' => 'zendesk')
    expect(added).to have_been_requested.once
  end

  it 'creates a Notion import with its picks named the way the agent expects' do
    notion = zendesk.merge(id: 6, kind: 'notion')
    added = stub_request(:post, "#{agent_account_url}/sources")
            .with(body: { kind: 'notion', settings: { pageIds: %w[p1 p2] } }.to_json)
            .to_return(status: 201, body: { source: notion }.to_json, headers: json)
    with_modified_env(**env) do
      post "#{path}/sources", params: { kind: 'notion', settings: { page_ids: %w[p1 p2] } }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:created)
    expect(added).to have_been_requested.once
  end

  it 'still adds a website when there is no kind' do
    added = stub_request(:post, "#{agent_account_url}/sources").with(body: { url: 'https://shop.example.com' }.to_json)
                                                               .to_return(status: 201, body: { source: zendesk }.to_json, headers: json)
    with_modified_env(**env) do
      post "#{path}/sources", params: { url: 'https://shop.example.com' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:created)
    expect(added).to have_been_requested.once
  end

  it "passes on the agent's reason when it refuses an import" do
    stub_request(:post, "#{agent_account_url}/sources").to_return(status: 422, body: { error: 'That address is already imported.' }.to_json,
                                                                  headers: json)
    with_modified_env(**env) do
      post "#{path}/sources", params: { kind: 'zendesk', url: 'https://help.example.com' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('That address is already imported.')
  end

  it 'lists the Notion pages that can be picked' do
    choices = [{ id: 'p1', title: 'Returns' }]
    stub_request(:get, "#{agent_account_url}/imports/notion/choices").to_return(status: 200, body: { choices: choices }.to_json, headers: json)
    with_modified_env(**env) do
      get "#{path}/imports/notion/choices", headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body['choices']).to eq(choices.map(&:stringify_keys))
  end

  it 'passes a missing sign-in message through' do
    stub_request(:get, "#{agent_account_url}/imports/notion/choices")
      .to_return(status: 409, body: { error: 'Sign in to Notion first.' }.to_json, headers: json)
    with_modified_env(**env) do
      get "#{path}/imports/notion/choices", headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('Sign in to Notion first.')
  end

  it "passes on the agent's sentence when the other service didn't answer it" do
    stub_request(:get, "#{agent_account_url}/imports/notion/choices")
      .to_return(status: 502, body: { error: "Couldn't load your Notion list. Try again later." }.to_json, headers: json)
    with_modified_env(**env) do
      get "#{path}/imports/notion/choices", headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:bad_gateway)
    expect(response.parsed_body['error']).to eq("Couldn't load your Notion list. Try again later.")
  end

  it 'says Magpie AI is unreachable when the agent does not answer' do
    stub_request(:get, "#{agent_account_url}/imports/notion/choices").to_timeout
    with_modified_env(**env) do
      get "#{path}/imports/notion/choices", headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:bad_gateway)
    expect(response.parsed_body['error']).to eq(I18n.t('magpie.ai_agent.unreachable'))
  end

  context 'with the time listing and starting an import get' do
    before do
      stub_request(:get, "#{agent_account_url}/imports/notion/choices").to_return(status: 200, body: { choices: [] }.to_json, headers: json)
      stub_request(:post, "#{agent_account_url}/sources").to_return(status: 201, body: { source: zendesk }.to_json, headers: json)
      allow(HTTParty).to receive(:get).and_call_original
      allow(HTTParty).to receive(:post).and_call_original
    end

    def list_and_start(extra_env = {})
      with_modified_env(**env, **extra_env) do
        get "#{path}/imports/notion/choices", headers: admin.create_new_auth_token, as: :json
        post "#{path}/sources", params: { kind: 'zendesk', url: 'https://help.example.com' }, headers: admin.create_new_auth_token, as: :json
      end
    end

    it 'gives up one second before the web server would end the request' do
      list_and_start

      expect(HTTParty).to have_received(:get).with("#{agent_account_url}/imports/notion/choices", hash_including(timeout: 14))
      expect(HTTParty).to have_received(:post).with("#{agent_account_url}/sources", hash_including(timeout: 14))
    end

    it 'waits up to 45 seconds when the web server allows longer' do
      list_and_start(RACK_TIMEOUT_SERVICE_TIMEOUT: '50')

      expect(HTTParty).to have_received(:get).with("#{agent_account_url}/imports/notion/choices", hash_including(timeout: 45))
      expect(HTTParty).to have_received(:post).with("#{agent_account_url}/sources", hash_including(timeout: 45))
    end
  end

  it 'escapes the kind it asks the agent about' do
    listed = stub_request(:get, "#{agent_account_url}/imports/no%20tion/choices").to_return(status: 404, body: '', headers: json)
    with_modified_env(**env) do
      get "#{path}/imports/no%20tion/choices", headers: admin.create_new_auth_token, as: :json
    end

    expect(listed).to have_been_requested.once
  end

  it 'refuses picks that are not an object' do
    with_modified_env(**env) do
      patch "#{path}/sources/7/settings", params: { settings: 'p1' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq(I18n.t('magpie.ai_agent.import_settings_invalid'))
  end

  it 'saves the picks of a Confluence import' do
    confluence = zendesk.merge(id: 7, kind: 'confluence', status: 'reading')
    saved = stub_request(:patch, "#{agent_account_url}/sources/7/settings")
            .with(body: { spaceKeys: %w[HELP DOCS] }.to_json)
            .to_return(status: 200, body: { source: confluence }.to_json, headers: json)
    with_modified_env(**env) do
      patch "#{path}/sources/7/settings", params: { settings: { space_keys: %w[HELP DOCS] } }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body['source']).to include('id' => 7, 'kind' => 'confluence')
    expect(saved).to have_been_requested.once
  end

  it 'passes on the reason when the picks are refused' do
    stub_request(:patch, "#{agent_account_url}/sources/7/settings").to_return(status: 422, body: { error: 'Choose what to import.' }.to_json,
                                                                              headers: json)
    with_modified_env(**env) do
      patch "#{path}/sources/7/settings", params: { settings: { page_ids: [] } }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('Choose what to import.')
  end

  it 'is for administrators only' do
    with_modified_env(**env) do
      get "#{path}/imports/notion/choices", headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)

      patch "#{path}/sources/7/settings", params: { settings: { page_ids: ['p1'] } }, headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)

      post "#{path}/sources", params: { kind: 'zendesk', url: 'https://help.example.com' }, headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)
    end
  end
end
