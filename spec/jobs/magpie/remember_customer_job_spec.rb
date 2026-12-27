require 'rails_helper'

RSpec.describe Magpie::RememberCustomerJob do
  let(:account) { create(:account, magpie_remembers_customers: true) }
  let(:contact) { create(:contact, account: account, email: 'kim@example.com') }
  let(:conversation) { create(:conversation, account: account, contact: contact) }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/chats/memories" }

  before { create(:message, account: account, conversation: conversation, content: 'We moved to the Pro plan', created_at: 1.hour.ago) }

  def remember(resolved_at: Time.zone.now)
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { described_class.perform_now(conversation, resolved_at) }
  end

  def answer_with(*memories, status: 200)
    body = status == 200 ? { memories: memories } : { error: 'close to the monthly limit' }
    stub_request(:post, url).to_return(status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it 'adds new facts and replaces one that changed' do
    old = contact.magpie_memories.create!(account: account, content: 'Uses the Starter plan')
    call = answer_with({ content: 'Uses the Pro plan', replaces: old.id }, { content: 'Prefers email', replaces: nil })
    remember
    expect(contact.magpie_memories.pluck(:id, :content)).to include([old.id, 'Uses the Pro plan'])
    expect(contact.magpie_memories.pluck(:content)).to contain_exactly('Uses the Pro plan', 'Prefers email')
    expect(call.with(body: { history: [{ role: 'customer', content: 'We moved to the Pro plan' }],
                             known: [{ id: old.id, content: 'Uses the Starter plan' }] }.to_json)).to have_been_requested
  end

  it "never touches another customer's memory" do
    other = create(:contact, account: account).magpie_memories.create!(account: account, content: 'Uses Shopify')
    answer_with({ content: 'Uses the Pro plan', replaces: other.id })
    remember
    expect(other.reload.content).to eq('Uses Shopify')
    expect(contact.magpie_memories.count).to eq(1)
  end

  it 'keeps the 20 newest' do
    20.times { |n| contact.magpie_memories.create!(account: account, content: "Fact #{n}", updated_at: (30 - n).days.ago) }
    answer_with({ content: 'Prefers email', replaces: nil })
    remember
    expect(contact.magpie_memories.count).to eq(20)
    expect(contact.magpie_memories.pluck(:content)).to contain_exactly('Prefers email', *(1..19).map { |n| "Fact #{n}" })
  end

  it 'reads only what was written since the chat was last resolved' do
    create(:reporting_event, account: account, conversation: conversation, name: 'conversation_resolved', event_end_time: 30.minutes.ago)
    now = Time.zone.now
    create(:reporting_event, account: account, conversation: conversation, name: 'conversation_resolved', event_end_time: now)
    call = answer_with
    remember(resolved_at: now)
    expect(call).not_to have_been_requested

    create(:message, account: account, conversation: conversation, content: 'I prefer email')
    remember(resolved_at: now)
    expect(call.with { |sent| JSON.parse(sent.body)['history'].pluck('content') == ['I prefer email'] }).to have_been_requested.once
  end

  it 'does nothing when the team turned it off or blocked the customer' do
    call = answer_with
    contact.update!(blocked: true)
    remember
    contact.update!(blocked: false)
    account.update!(magpie_remembers_customers: false)
    remember
    expect(call).not_to have_been_requested
  end

  it 'leaves the chat out near the monthly limit' do
    answer_with(status: 429)
    expect { remember }.not_to raise_error
    expect(contact.magpie_memories).to be_empty
  end
end
