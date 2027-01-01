require 'rails_helper'

RSpec.describe 'Adding a website from an AI app', type: :request do
  include_context 'with an MCP connection'

  let!(:account) { connected_account('Capybaroar') }
  let(:sources_url) { "#{agent_url}/internal/accounts/#{account.id}/sources" }
  let(:website) { 'https://capybaroar.example.com/' }

  def add_website(account_id: account.id, url: website)
    post "/internal/mcp/accounts/#{account_id}/websites", params: { url: url }, headers: mcp_headers, as: :json
  end

  def stub_sources(status, body)
    stub_request(:post, sources_url).with(body: { url: website, use_for_magpie: false }.to_json)
                                    .to_return(status: status, headers: json, body: body.to_json)
  end

  # The stub only takes a website that starts switched off, so Magpie can't answer from it before a person allows it.
  it 'adds a website to an account that is connected, switched off' do
    stub_state(connected: true)
    stub_sources(201, { source: { id: 7, kind: 'website', name: website, title: nil, status: 'reading', pages: 0 } })

    add_website

    expect(response).to have_http_status(:created)
    expect(response.parsed_body).to eq('source' => { 'id' => 7, 'url' => website, 'status' => 'reading' })
  end

  it 'connects the account first if needed' do
    stub_state(connected: false)
    connect = stub_connect
    stub_sources(201, { source: { id: 7, kind: 'website', name: website, status: 'reading' } })

    add_website

    expect(response).to have_http_status(:created)
    expect(connect).to have_been_requested.once
  end

  it 'passes on a refusal' do
    stub_state(connected: true)

    { 422 => 'That website is already added.', 429 => 'Wait a minute.' }.each do |status, sentence|
      stub_sources(status, { error: sentence })
      add_website

      expect(response).to have_http_status(status)
      expect(response.parsed_body).to eq('error' => sentence)
    end
  end

  it "says so when the agent service can't be reached" do
    stub_request(:get, "#{agent_url}/internal/accounts/#{account.id}").to_timeout

    add_website

    expect(response).to have_http_status(:bad_gateway)
    expect(response.parsed_body).to eq('error' => 'Magpie AI is unreachable right now. Try again in a minute.')
  end

  it 'says so when the agent service stops answering while it adds the website' do
    stub_state(connected: true)
    added = stub_request(:post, sources_url).to_timeout

    add_website

    expect(added).to have_been_requested.once
    expect(response).to have_http_status(:bad_gateway)
    expect(response.parsed_body).to eq('error' => 'Magpie AI is unreachable right now. Try again in a minute.')
  end

  it 'asks to try again when another request never finishes connecting the account' do
    while_connecting(account) { add_website }

    # Nothing was added, so this is a 4xx: the agent shows its sentence to the person.
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body).to eq('error' => 'Magpie AI is unreachable right now. Try again in a minute.')
  end

  it 'refuses another account' do
    others = [create(:account), create(:account_user, user: user, account: create(:account), role: :agent).account,
              connected_account('Suspended').tap(&:suspended!)]

    [*others.map(&:id), 0].each do |account_id|
      add_website(account_id: account_id)

      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body).to eq('error' => "You can't manage this account with this connection.")
    end
  end

  it 'refuses an account whose trial has ended, as the rest of its API does' do
    account.create_billing!(trial_ends_at: 1.day.ago)

    with_modified_env(BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie') { add_website }

    expect(response).to have_http_status(:payment_required)
    expect(response.parsed_body).to eq('error' => 'Your trial has ended. An administrator can choose a plan in Settings → Billing.')
  end

  context 'without magpie:manage' do
    let(:scopes) { 'magpie:read magpie:suggest' }

    it 'needs the scope' do
      add_website

      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body).to eq('error' => "This connection can't make changes in your accounts. Connect your AI app again to allow it.")
    end
  end
end
