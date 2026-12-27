require 'rails_helper'

# What the Magpie AI bot reads about a chat that people using the API don't get.
RSpec.describe 'Magpie bot reads', type: :request do
  let(:account) { create(:account) }
  let(:inbox) { create(:inbox, account: account, working_hours_enabled: true) }
  let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:contact) { conversation.contact }

  before { create(:agent_bot_inbox, inbox: inbox, agent_bot: bot) }

  def read(path, as: bot.access_token.token)
    get "/api/v1/accounts/#{account.id}/#{path}", headers: { api_access_token: as }, as: :json
    response.parsed_body
  end

  it 'says whether the channel is open, or null without business hours' do
    # A Monday, with the default hours of 9:00 to 17:00.
    travel_to(Time.utc(2026, 12, 28, 10)) { expect(read("conversations/#{conversation.display_id}")['meta']['inbox_open']).to be(true) }
    travel_to(Time.utc(2026, 12, 28, 21)) { expect(read("conversations/#{conversation.display_id}")['meta']['inbox_open']).to be(false) }

    inbox.update!(working_hours_enabled: false)
    expect(read("conversations/#{conversation.display_id}")['meta']).to include('inbox_open' => nil)
  end

  it 'says whether the plan has room to answer the chat' do
    env = { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' }
    expect(read("conversations/#{conversation.display_id}")['meta']['plan_covers']).to be(true)

    stub_const('Magpie::Billing::Plans::PLANS', { 'starter' => { ai_conversations: 1 } })
    AccountBilling.create!(account: account, trial_ends_at: 3.days.from_now)
    AiConversationUsage.create!(account: account, conversation: create(:conversation, account: account))
    with_modified_env(**env) { expect(read("conversations/#{conversation.display_id}")['meta']['plan_covers']).to be(false) }
  end

  it "gives the bot the customer's labels" do
    contact.update!(label_list: %w[vip b2b])
    expect(read("contacts/#{contact.id}")['payload']['labels']).to match_array(%w[vip b2b])
  end

  it 'leaves these out for a person' do
    token = create(:user, :administrator, account: account).access_token.token
    expect(read("contacts/#{contact.id}", as: token)['payload']).not_to have_key('labels')
    expect(read("conversations/#{conversation.display_id}", as: token)['meta'].keys).not_to include('inbox_open', 'plan_covers')
  end
end
