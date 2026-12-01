require 'rails_helper'

RSpec.describe Magpie::OnboardingSetup do
  let(:account) { create(:account, custom_attributes: { 'website' => 'tidewellcoffee.com' }) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:inbox) { create(:inbox, account: account) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:team) { "#{agent_url}/internal/accounts/#{account.id}" }

  def stub_agent(sources: [])
    stub_turning_on
    stub_request(:get, "#{team}/sources").to_return(status: 200, headers: json, body: { sources: sources }.to_json)
  end

  def stub_turning_on
    off = { connected: false, mode: 'off', inbox_ids: [] }
    on = { connected: true, mode: 'draft', inbox_ids: [inbox.id] }
    addresses = { hook_url: 'https://agent.example.com/hooks/chatwoot/h', panel_url: 'https://agent.example.com/panel/p' }
    stub_request(:get, team).to_return({ status: 200, headers: json, body: off.to_json }, { status: 200, headers: json, body: on.to_json })
    stub_request(:post, "#{team}/connect").to_return(status: 200, headers: json, body: addresses.to_json)
    stub_request(:put, team).with(body: on.except(:connected).to_json).to_return(status: 200, headers: json, body: on.to_json)
  end

  def perform
    with_modified_env(**env) { described_class.new(account: account, user: admin, inbox: inbox).perform }
  end

  it 'turns Magpie on in Draft mode for the chat widget and gives it the website to read' do
    stub_agent
    source = { id: 1, kind: 'website', status: 'reading' }
    website = stub_request(:post, "#{team}/sources").with(body: { url: 'https://tidewellcoffee.com' }.to_json)
                                                    .to_return(status: 201, headers: json, body: { source: source }.to_json)

    perform

    bot = account.agent_bots.find_by!(name: Magpie::AiAgent::BOT_NAME)
    expect(inbox.reload.agent_bot).to eq(bot)
    expect(inbox.agent_bot_inbox).to be_active
    expect(website).to have_been_requested
  end

  it 'keeps a website address that already has a scheme' do
    account.update!(custom_attributes: { 'website' => 'http://ledgerly.io' })
    stub_agent
    website = stub_request(:post, "#{team}/sources").with(body: { url: 'http://ledgerly.io' }.to_json)
                                                    .to_return(status: 201, headers: json, body: { source: {} }.to_json)

    perform

    expect(website).to have_been_requested
  end

  it 'does not add the website twice when the job runs again' do
    stub_agent(sources: [{ id: 1, kind: 'website', status: 'ready' }])

    perform

    expect(a_request(:post, "#{team}/sources")).not_to have_been_made
  end

  it 'still turns Magpie on when the agent turns the website down' do
    stub_agent
    stub_request(:post, "#{team}/sources").to_return(status: 422, headers: json, body: { error: 'Only public websites can be read.' }.to_json)

    expect { perform }.not_to raise_error
    expect(inbox.reload.agent_bot_inbox).to be_active
  end
end
