require 'rails_helper'

RSpec.describe Magpie::CheckChatJob do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/chats/sort" }
  let(:asked) { [] }
  let(:sorted) { { labels: [], priority: nil, yes: [] } }

  around { |example| with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run } }

  before do
    account.enable_features!('captain_tasks')
    stub_request(:post, url).to_return do |request|
      asked << JSON.parse(request.body)
      { status: 200, headers: { 'Content-Type' => 'application/json' }, body: { chats: [{ id: conversation.id, **sorted }] }.to_json }
    end
  end

  def write(content, type: :incoming, at: 3.minutes.ago, **rest)
    create(:message, account: account, inbox: conversation.inbox, conversation: conversation, message_type: type, content: content,
                     created_at: at, **rest)
  end

  def magpie_rule(description, event_name: 'message_created')
    condition = { attribute_key: 'captain_condition', filter_operator: 'detects', values: [description], query_operator: nil }
    create(:automation_rule, account: account, event_name: event_name, conditions: [condition],
                             actions: [{ action_name: 'add_label', action_params: ['cancelling'] }])
  end

  describe 'waiting' do
    it 'keeps one job for ten quick messages, and only when the team set something up' do
      message = write('Hi')
      listener = MagpieCheckListener.instance
      event = Events::Base.new('message.created', Time.zone.now, message: message)
      expect { listener.message_created(event) }.not_to have_enqueued_job(described_class)
      create(:magpie_topic, account: account)
      expect { 10.times { listener.message_created(event) } }.to have_enqueued_job(described_class).with(conversation).once
    end

    it 'waits longer while people are still writing' do
      create(:magpie_topic, account: account)
      write('Hi', at: 30.seconds.ago)
      expect { described_class.perform_now(conversation) }.to have_enqueued_job(described_class).with(conversation)
      expect(asked).to be_empty
    end
  end

  describe 'a new chat' do
    let(:sorted) { { labels: ['billing'], priority: 'high', yes: [] } }

    before { create(:label, account: account, title: 'vip') }

    it 'gets the labels Magpie may add by itself, and a priority' do
      create(:label, account: account, title: 'billing', description: 'Charges', magpie_applies: true)
      account.update!(magpie_sets_priority: true)
      write('I was charged twice')
      described_class.perform_now(conversation)
      expect(asked.first).to include('labels' => [{ 'title' => 'billing', 'description' => 'Charges' }], 'priority' => true)
      expect(conversation.reload).to have_attributes(label_list: ['billing'], priority: 'high')

      write('Any news?', at: 2.5.minutes.ago)
      described_class.perform_now(conversation)
      expect(asked.size).to eq(1)
    end

    it 'keeps the priority a teammate set' do
      account.update!(magpie_sets_priority: true)
      conversation.update!(priority: 'low')
      write('I was charged twice')
      described_class.perform_now(conversation)
      expect(asked).to be_empty
      expect(conversation.reload.priority).to eq('low')
    end
  end

  describe 'topics' do
    let(:topic) { create(:magpie_topic, account: account, slack_channel_id: 'C1') }
    let(:sorted) { { labels: [], priority: nil, yes: [0] } }

    before do
      create(:automation_rule, account: account, event_name: 'monitor_matched', monitor_id: topic.id, conditions: [],
                               actions: [{ action_name: 'add_label', action_params: ['refund'] }])
      write('I want my money back')
    end

    it 'sets off Slack and automations once per chat' do
      expect { described_class.perform_now(conversation) }.to have_enqueued_job(Magpie::TopicSlackJob).with(topic, conversation).once
      expect(topic.matches.pluck(:conversation_id)).to eq([conversation.id])
      expect(conversation.reload.label_list).to eq(['refund'])

      write('Hello? My money?', at: 2.5.minutes.ago)
      expect { described_class.perform_now(conversation) }.not_to have_enqueued_job(Magpie::TopicSlackJob)
      expect(asked.size).to eq(1)
    end

    it 'says on the topic when checking stopped, picks up later, and clears it' do
      stub_request(:post, url).to_return(status: 429, headers: { 'Content-Type' => 'application/json' }, body: { error: 'near limit' }.to_json)
      described_class.perform_now(conversation)
      expect(topic.reload.error_code).to eq('spending_limit')
      expect(topic.matches).to be_empty

      stub_request(:post, url).to_return(status: 200, headers: { 'Content-Type' => 'application/json' },
                                         body: { chats: [{ id: conversation.id, **sorted }] }.to_json)
      described_class.perform_now(conversation)
      expect(topic.reload.error_code).to be_nil
      expect(topic.matches.count).to eq(1)
    end
  end

  describe 'automations' do
    let(:sorted) { { labels: [], priority: nil, yes: [1] } }

    it 'answers every rule and topic in one call, and runs the ones that match' do
      create(:magpie_topic, account: account)
      rule = magpie_rule('the customer wants to cancel')
      AutomationRuleListener.instance.message_created(Events::Base.new('message.created', Time.zone.now, message: write('Please cancel my plan')))
      expect(described_class).to have_been_enqueued.with(conversation)

      described_class.perform_now(conversation)
      expect(asked.size).to eq(1)
      expect(asked.first['questions']).to eq([{ 'text' => 'A customer asks for their money back', 'newest_only' => false },
                                              { 'text' => rule.conditions.first['values'].first, 'newest_only' => true }])
      expect(conversation.reload.label_list).to eq(['cancelling'])
    end

    context 'with a rule for new chats' do
      let(:sorted) { { labels: [], priority: nil, yes: [0] } }

      before { magpie_rule('the customer wants to cancel', event_name: 'conversation_created') }

      it 'runs it on the first check of a new chat' do
        write('Please cancel my plan')
        described_class.perform_now(conversation)
        expect(conversation.reload.label_list).to eq(['cancelling'])
      end

      it "doesn't run it on the first check of an old chat" do
        conversation.update!(created_at: 3.months.ago)
        write('Please cancel my plan')
        described_class.perform_now(conversation)
        expect(asked).to be_empty
        expect(conversation.reload.label_list).to be_empty
      end
    end

    it 'leaves out what was read before, and messages a rule wrote' do
      magpie_rule('the customer wants to cancel')
      write('Hi')
      described_class.perform_now(conversation)
      write('We will look into it', type: :outgoing, at: 2.5.minutes.ago, content_attributes: { automation_rule_id: 1 })
      described_class.perform_now(conversation)
      expect(asked.size).to eq(1)
    end
  end
end
