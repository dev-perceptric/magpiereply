require 'rails_helper'

RSpec.describe 'Settings: AI agent apps', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent/apps" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/apps" }
  let(:json) { { 'Content-Type' => 'application/json' } }

  def as(user, method, path)
    with_modified_env(**env) do
      public_send(method, path, headers: user.create_new_auth_token, as: :json)
    end
  end

  it 'lists the apps and their state' do
    stub_request(:get, internal).to_return(status: 200, headers: json, body: { apps: [{ provider: 'stripe', status: 'connected' }] }.to_json)
    as(admin, :get, base)

    expect(response.parsed_body['apps']).to eq([{ 'provider' => 'stripe', 'status' => 'connected' }])
  end

  it "hands back the app's sign-in page" do
    stub_request(:post, "#{internal}/linear/connect")
      .to_return(status: 200, headers: json, body: { authorize_url: 'https://mcp.linear.app/authorize?state=s' }.to_json)
    as(admin, :post, "#{base}/linear/connect")

    expect(response.parsed_body).to eq('authorize_url' => 'https://mcp.linear.app/authorize?state=s')
  end

  it 'starts the sign-in of an import-only app such as Notion' do
    connect = stub_request(:post, "#{internal}/notion/connect")
              .to_return(status: 200, headers: json, body: { authorize_url: 'https://mcp.notion.com/authorize?state=s' }.to_json)
    as(admin, :post, "#{base}/notion/connect")

    expect(response).to have_http_status(:ok)
    expect(connect).to have_been_requested.once
    expect(response.parsed_body).to eq('authorize_url' => 'https://mcp.notion.com/authorize?state=s')
  end

  it 'starts and removes the sign-in of Intercom and Atlassian' do
    %w[intercom atlassian].each do |provider|
      stub_request(:post, "#{internal}/#{provider}/connect")
        .to_return(status: 200, headers: json, body: { authorize_url: "https://#{provider}.example/authorize" }.to_json)
      removed = stub_request(:delete, "#{internal}/#{provider}").to_return(status: 200, headers: json, body: { status: 'disconnected' }.to_json)

      as(admin, :post, "#{base}/#{provider}/connect")
      expect(response.parsed_body).to eq('authorize_url' => "https://#{provider}.example/authorize")
      as(admin, :delete, "#{base}/#{provider}")
      expect(removed).to have_been_requested.once
    end
  end

  it 'passes the store address on when connecting Shopify' do
    connect = stub_request(:post, "#{internal}/shopify/connect")
              .with(body: { shop: 'acme.myshopify.com' }.to_json)
              .to_return(status: 200, headers: json, body: { authorize_url: 'https://acme.myshopify.com/admin/oauth/authorize?state=s' }.to_json)
    with_modified_env(**env) do
      post "#{base}/shopify/connect", params: { shop: 'acme.myshopify.com' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(connect).to have_been_requested.once
    expect(response.parsed_body).to eq('authorize_url' => 'https://acme.myshopify.com/admin/oauth/authorize?state=s')
  end

  it "passes on the agent's reason when an app isn't set up" do
    stub_request(:post, "#{internal}/hubspot/connect")
      .to_return(status: 422, headers: json, body: { error: "HubSpot isn't set up on this installation yet." }.to_json)
    as(admin, :post, "#{base}/hubspot/connect")

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq("HubSpot isn't set up on this installation yet.")
  end

  it 'connects Cal.com with a key, without a sign-in page' do
    connect = stub_request(:post, "#{internal}/calcom/connect")
              .with(body: { api_key: 'cal_live_1' }).to_return(status: 200, headers: json, body: { status: 'connected' }.to_json)
    with_modified_env(**env) do
      post "#{base}/calcom/connect", params: { api_key: 'cal_live_1' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response.parsed_body).to eq('status' => 'connected')
    expect(connect).to have_been_requested.once
  end

  it 'connects a status page by its address' do
    connect = stub_request(:post, "#{internal}/statuspage/connect")
              .with(body: { api_key: 'status.acme.com' }).to_return(status: 200, headers: json, body: { status: 'connected' }.to_json)
    with_modified_env(**env) do
      post "#{base}/statuspage/connect", params: { api_key: 'status.acme.com' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response.parsed_body).to eq('status' => 'connected')
    expect(connect).to have_been_requested.once
  end

  it 'disconnects an app, refuses unknown ones and is for administrators only' do
    removed = stub_request(:delete, "#{internal}/stripe").to_return(status: 200, headers: json, body: { status: 'disconnected' }.to_json)
    as(admin, :delete, "#{base}/stripe")
    expect(removed).to have_been_requested.once

    as(admin, :post, "#{base}/paypal/connect")
    expect(response).to have_http_status(:not_found)

    as(agent, :get, base)
    expect(response).to have_http_status(:unauthorized)
  end
end
