require 'rails_helper'

RSpec.describe 'What Magpie remembers', type: :request do
  let(:account) { create(:account, magpie_remembers_customers: true) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:contact) { create(:contact, account: account) }
  let!(:memory) { contact.magpie_memories.create!(account: account, content: 'Uses the Pro plan') }
  let(:path) { "/api/v1/accounts/#{account.id}/contacts/#{contact.id}/magpie_memories" }

  def auth(user)
    user.create_new_auth_token
  end

  it 'lists, corrects and deletes them for anyone on the team' do
    get path, headers: auth(agent), as: :json
    expect(response.parsed_body['memories'].pluck('content')).to eq(['Uses the Pro plan'])

    patch "#{path}/#{memory.id}", headers: auth(agent), params: { content: 'Uses the Growth plan' }, as: :json
    expect(response.parsed_body['memory']['content']).to eq('Uses the Growth plan')

    patch "#{path}/#{memory.id}", headers: auth(agent), params: { content: '' }, as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    delete "#{path}/#{memory.id}", headers: auth(agent), as: :json
    expect(response).to have_http_status(:no_content)
    expect(Magpie::Memory.count).to eq(0)
  end

  it "doesn't reach another customer's memory" do
    other = create(:contact, account: account)
    delete "/api/v1/accounts/#{account.id}/contacts/#{other.id}/magpie_memories/#{memory.id}", headers: auth(agent), as: :json
    expect(response).to have_http_status(:not_found)
  end

  it 'gives them to Magpie with the contact only while the team has it on' do
    contact_path = "/api/v1/accounts/#{account.id}/contacts/#{contact.id}"
    get contact_path, headers: auth(agent), as: :json
    expect(response.parsed_body['payload']['magpie_memories']).to eq(['Uses the Pro plan'])
    account.update!(magpie_remembers_customers: false)
    get contact_path, headers: auth(agent), as: :json
    expect(response.parsed_body['payload']).not_to have_key('magpie_memories')
  end

  it 'lets an admin clear all of them, and nobody else' do
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) do
      all = "/api/v1/accounts/#{account.id}/ai_agent/memories"
      delete all, headers: auth(agent), as: :json
      expect(response).to have_http_status(:unauthorized)
      kept = create(:contact).then { |stranger| stranger.magpie_memories.create!(account: stranger.account, content: 'Prefers email') }
      get all, headers: auth(admin), as: :json
      expect(response.parsed_body).to eq('count' => 1)
      delete all, headers: auth(admin), as: :json
      expect(Magpie::Memory.all).to contain_exactly(kept)
    end
  end

  it 'turns on from the account settings' do
    account.update!(magpie_remembers_customers: false)
    patch "/api/v1/accounts/#{account.id}", headers: auth(admin), params: { magpie_remembers_customers: true }, as: :json
    expect(account.reload.magpie_remembers_customers).to be(true)
  end

  it 'moves with a customer who is merged, and goes with one who is deleted' do
    base = create(:contact, account: account)
    ContactMergeAction.new(account: account, base_contact: base, mergee_contact: contact).perform
    expect(base.magpie_memories.pluck(:content)).to eq(['Uses the Pro plan'])
    base.destroy!
    expect(Magpie::Memory.count).to eq(0)
  end

  it 'reads a chat once it is resolved' do
    conversation = create(:conversation, account: account, contact: contact)
    event = Events::Base.new('conversation.resolved', Time.zone.now, conversation: conversation)
    expect { MagpieMemoryListener.instance.conversation_resolved(event) }.not_to have_enqueued_job(Magpie::RememberCustomerJob)
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) do
      expect { MagpieMemoryListener.instance.conversation_resolved(event) }.to have_enqueued_job(Magpie::RememberCustomerJob)
    end
  end
end
