require 'rails_helper'

RSpec.describe Magpie::Topic do
  let(:account) { create(:account) }
  let(:topic) { create(:magpie_topic, account: account) }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/chats/sort" }

  around { |example| with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run } }

  def chat(said, created_at: 1.day.ago)
    create(:conversation, account: account, created_at: created_at).tap do |conversation|
      create(:message, account: account, inbox: conversation.inbox, conversation: conversation, message_type: :incoming, content: said)
    end
  end

  describe 'looking back' do
    before do
      stub_request(:post, url).to_return do |request|
        chats = JSON.parse(request.body)['chats'].map do |sent|
          { id: sent['id'], labels: [], priority: nil, yes: sent['history'].to_s.include?('money') ? [0] : [] }
        end
        { status: 200, headers: { 'Content-Type' => 'application/json' }, body: { chats: chats }.to_json }
      end
    end

    it 'finds the matching chats of the last days without setting off alerts' do
      about_money = chat('I want my money back')
      chat('Where is my parcel?')
      chat('Money again', created_at: 9.days.ago)
      topic.update!(slack_channel_id: 'C1')
      perform_enqueued_jobs(only: Magpie::LookBackJob) { topic.look_back(7.days.ago) }
      expect(topic.matches.pluck(:conversation_id)).to eq([about_money.id])
      expect(topic.reload.state).to eq('live')
      expect(Magpie::TopicSlackJob).not_to have_been_enqueued
    end

    it 'starts over with a new description, and drops work on the old one' do
      about_money = chat('I want my money back')
      topic.matches.create!(conversation: about_money)
      old_version = topic.version
      topic.change_condition(condition: 'A customer asks about money')
      expect(topic.matches.count).to eq(0)
      expect(topic.state).to eq('scanning')
      Magpie::LookBackJob.perform_now(topic, old_version, [about_money.id])
      expect(topic.matches.count).to eq(0)
    end

    it 'stops at the spending limit and says so' do
      stub_request(:post, url).to_return(status: 429, headers: { 'Content-Type' => 'application/json' }, body: { error: 'close' }.to_json)
      about_money = chat('I want my money back')
      topic.look_back(7.days.ago)
      Magpie::LookBackJob.perform_now(topic, topic.version, [about_money.id])
      expect(topic.reload).to have_attributes(error_code: 'spending_limit', looked_back_at: nil)
    end
  end

  describe 'pausing' do
    before { topic.update!(paused_at: 2.days.ago) }

    it 'reads the chats it missed' do
      missed = chat('I want my money back')
      chat('Old', created_at: 3.days.ago)
      topic.resume(catch_up: true)
      expect(Magpie::LookBackJob).to have_been_enqueued.with(topic, topic.version, [missed.id])
      expect(topic.gaps).to eq([])
    end

    it 'leaves a gap when it starts from now' do
      topic.resume(catch_up: false)
      expect(Magpie::LookBackJob).not_to have_been_enqueued
      expect(topic.covers?(3.days.ago, 60.hours.ago)).to be(true)
      expect(topic.covers?(1.day.ago, 12.hours.ago)).to be(false)
      expect(topic.covers?(8.days.ago, 7.days.ago)).to be(false)
    end

    it "doesn't count days it never read when it was paused before its first look back finished" do
      topic.update!(paused_at: 35.days.ago, covered_from: 42.days.ago, looked_back_at: nil)
      topic.resume(catch_up: true)
      expect(topic.covered_from).to be_within(1.minute).of(30.days.ago)
      expect(topic.gaps.size).to eq(1)
    end
  end
end
