require 'rails_helper'

RSpec.describe Magpie::StaffAnswer do
  let(:agent_url) { 'http://agent-api:8080' }
  let(:account) { create(:account) }
  let(:person) { create(:user, account: account, role: :agent) }
  let(:inbox) { create(:inbox, account: account) }
  let(:chat) { create(:conversation, account: account, inbox: inbox) }
  let(:hidden) { create(:conversation, account: account) }
  let(:thread) { Magpie::StaffThread.new(account: account, user: person, title: 'Who waits?') }
  let(:question) { thread.ask('Who waits?', chat) }
  let(:step_url) { "#{agent_url}/internal/accounts/#{account.id}/staff/step" }
  let(:sent) { [] }

  before do
    create(:inbox_member, inbox: inbox, user: person)
    create(:agent_bot, account: account, name: 'Magpie AI')
    stub_request(:get, "#{agent_url}/internal/accounts/#{account.id}").to_return(json(connected: true))
  end

  def json(body, status = 200)
    { status: status, body: body.to_json, headers: { 'Content-Type' => 'application/json' } }
  end

  def calling(name, input)
    { usage_id: 5, answer: nil, assistant: [{ type: 'tool_use' }], done: [], calls: [{ id: 't1', name: name, input: input }] }
  end

  def answering(text, **details)
    { usage_id: 5, answer: text, is_reply: false, sources: [], assistant: [], done: [], calls: [], **details }
  end

  def answer_with(*steps)
    replies = steps.dup
    stub_request(:post, step_url).to_return do |request|
      sent << JSON.parse(request.body)
      json(replies.shift)
    end
    with_modified_env(MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40) { described_class.new(question).perform }
  end

  it "runs the tools as the person who asked, so they don't find other people's chats" do
    hidden
    answer_with(calling('find_chats', {}), answering('One chat waits.'))

    found = sent.second.dig('step', 'steps', 0, 'results', 0, 'output')
    expect(found['chats'].pluck('chat')).to eq([chat.display_id])
    expect(sent.pluck('usage_id')).to eq([nil, 5])
    expect(thread.messages.pluck(:message_type)).to eq(%w[user assistant_thinking assistant])
    expect(thread.messages.last.content).to eq('One chat waits.')
  end

  it 'will not read a chat the person cannot open' do
    answer_with(calling('read_chat', { chat: hidden.display_id }), answering('I can’t find it.'))
    expect(sent.second.dig('step', 'steps', 0, 'results', 0, 'output', 'error')).to include(hidden.display_id.to_s)
  end

  it 'sends the open chat with its customer' do
    create(:message, conversation: chat, account: account, content: 'Where is my order?')
    answer_with(answering('Yes, it shipped.', is_reply: true, sources: [{ title: 'Shipping', url: 'https://help.test/1' }]))

    expect(sent.first.dig('step', 'chat', 'text')).to include('Customer: Where is my order?')
    expect(sent.first.dig('step', 'chat', 'customer', 'email')).to eq(chat.contact.email)
    expect(thread.messages.last.message).to include('reply_suggestion' => true)
    expect(thread.messages.last.message['sources']).to eq([{ 'title' => 'Shipping', 'url' => 'https://help.test/1' }])
  end

  it 'ends with a card for a proposed change, and changes nothing' do
    answer_with(calling('propose_change', { action: 'set_status', status: 'resolved', chats: [chat.display_id] }))

    card = thread.messages.last
    expect(card).to be_assistant_approval
    expect(card.message['approval']).to include('status' => 'awaiting_approval', 'summary' => 'SET_STATUS_RESOLVED', 'count' => 1)
    expect(chat.reload).to be_open
    expect(sent.size).to eq(1)
  end

  it 'saves nothing after the person pressed Stop' do
    question
    stub_request(:post, step_url).to_return do
      question.stop
      json(answering('Too late.'))
    end
    with_modified_env(MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40) { described_class.new(question).perform }
    expect(thread.messages.pluck(:message_type)).to eq(%w[user])
  end

  it 'has the last step answer' do
    looking = calling('find_chats', {})
    answer_with(*Array.new(described_class::MAX_STEPS - 1, looking), answering('That is all I found.'))
    expect(sent.map { |body| body.dig('step', 'last') }).to eq([*Array.new(described_class::MAX_STEPS - 1, false), true])
  end

  it 'says why when the month is used up' do
    stub_request(:post, step_url).to_return(json({ error: 'Used up.' }, 429))
    with_modified_env(MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40) { described_class.new(question).perform }
    expect(thread.messages.last.content).to eq('Used up.')
  end

  it 'answers once when something unexpected breaks, so the question is not stuck or started over' do
    tools = instance_double(Magpie::StaffTools, conversation: nil, read: [])
    allow(tools).to receive(:call).and_raise(ActiveRecord::QueryCanceled)
    allow(Magpie::StaffTools).to receive(:new).and_return(tools)

    expect { answer_with(calling('find_chats', {})) }.not_to raise_error
    expect(thread.messages.last.message).to include('status' => 'failed')
    expect(thread.open_question).to be_nil
  end
end
