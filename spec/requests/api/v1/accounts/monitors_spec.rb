require 'rails_helper'

RSpec.describe 'Topics', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:headers) { admin.create_new_auth_token }
  let(:base) { "/api/v1/accounts/#{account.id}/monitors" }
  let(:topic) { create(:magpie_topic, account: account) }
  let(:details) { { name: 'Refunds', condition: 'A customer asks for money back', icon: 'chat-3-line', icon_color: '#3B82F6' } }

  around { |example| with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run } }

  before { account.enable_features!('captain_tasks') }

  def matching_chat(created_at)
    create(:conversation, account: account, created_at: created_at).tap { |conversation| topic.matches.create!(conversation: conversation) }
  end

  def refusal
    [response.status, response.parsed_body['error']]
  end

  it 'creates one, starts with the last 7 days and lists it' do
    expect { post base, params: details, headers: headers, as: :json }.to have_enqueued_job(Magpie::LookBackJob)
    expect(response.parsed_body).to include('name' => 'Refunds', 'processing' => { 'state' => 'scanning', 'errors' => false, 'error_codes' => [] })
    get base, headers: headers
    expect(response.parsed_body['payload'].pluck('name', 'recent_count')).to eq([['Refunds', 0]])
    expect(response.parsed_body['meta']).to eq('total_count' => 1, 'page' => 1, 'configured' => true)
  end

  it 'stops at 20, needs Magpie, and is for administrators' do
    create_list(:magpie_topic, 20, account: account)
    post base, params: details, headers: headers, as: :json
    expect(refusal).to eq([422, 'monitor_limit'])
    account.disable_features!('captain_tasks')
    post base, params: details, headers: headers, as: :json
    expect(refusal).to eq([422, 'not_configured'])
    get base, headers: create(:user, account: account, role: :agent).create_new_auth_token
    expect(response).to have_http_status(:unauthorized)
  end

  it 'charts matches by the day a chat started, and opens the chats behind a bar' do
    travel_to(Time.zone.local(2026, 12, 20, 12)) do
      recent = matching_chat(Time.zone.local(2026, 12, 19, 9))
      matching_chat(Time.zone.local(2026, 12, 19, 23, 30))
      range = { since: 7.days.ago.to_i, until: Time.current.to_i, interval: 'day', timezone: 'Asia/Ho_Chi_Minh' }
      get "#{base}/#{topic.id}/timeseries", params: range, headers: headers
      report = response.parsed_body
      bars = report['buckets'].select { |bucket| bucket['count'].positive? }
      # 23:30 UTC is already the next day there.
      expect(bars.map { |bar| Time.zone.at(bar['start']).in_time_zone('Asia/Ho_Chi_Minh').strftime('%d %H:%M') }).to eq(['19 00:00', '20 00:00'])
      expect(report).to include('total_count' => 2, 'interval' => 'day')

      first_bar = range.merge(bucket_start: bars.first['start'], data_revision: report['data_revision'])
      get "#{base}/#{topic.id}/conversations", params: first_bar, headers: headers
      expect(response.parsed_body['payload'].map { |record| record['conversation']['id'] }).to eq([recent.id])
      get "#{base}/#{topic.id}/conversations", params: first_bar.merge(data_revision: 0), headers: headers
      expect(response).to have_http_status(:conflict)
      get "#{base}/#{topic.id}/timeseries", params: range.merge(since: 40.days.ago.to_i), headers: headers
      expect(refusal).to eq([422, 'invalid_parameters'])
    end
  end

  it 'rejects a change made from an old copy' do
    patch "#{base}/#{topic.id}", params: { paused: true }, headers: headers, as: :json
    expect(response.parsed_body['paused_at']).to be_present
    patch "#{base}/#{topic.id}", params: details.merge(collection_version: 0), headers: headers, as: :json
    expect(refusal).to eq([409, 'monitor_changed'])
    post "#{base}/#{topic.id}/resume", params: { mode: 'from_now', collection_version: 1 }, headers: headers, as: :json
    expect(response.parsed_body['paused_at']).to be_nil
  end

  it 'joins the Slack channel before saving it' do
    create(:integrations_hook, account: account, app_id: 'slack')
    builder = instance_double(Integrations::Slack::ChannelBuilder)
    allow(Integrations::Slack::ChannelBuilder).to receive(:new).and_return(builder)
    allow(builder).to receive(:join).with('C1').and_return(false, true)
    patch "#{base}/#{topic.id}", params: { slack_channel_id: 'C1' }, headers: headers, as: :json
    expect(refusal).to eq([422, 'slack_channel'])
    patch "#{base}/#{topic.id}", params: { slack_channel_id: 'C1' }, headers: headers, as: :json
    expect(topic.reload.slack_channel_id).to eq('C1')
  end

  it 'tries a description on the newest chats' do
    conversation = create(:conversation, account: account)
    create(:message, account: account, inbox: conversation.inbox, conversation: conversation, message_type: :incoming, content: 'My money, please')
    create(:conversation, account: account)
    stub_request(:post, "http://agent-api:8080/internal/accounts/#{account.id}/chats/sort")
      .to_return(status: 200, headers: { 'Content-Type' => 'application/json' },
                 body: { chats: [{ id: conversation.id, labels: [], priority: nil, yes: [0] }] }.to_json)
    perform_enqueued_jobs(only: Magpie::PreviewTopicJob) { post "#{base}/preview", params: { condition: 'money back' }, headers: headers, as: :json }
    get "#{base}/preview/#{response.parsed_body['token']}", headers: headers
    expect(response.parsed_body).to include('status' => 'done', 'sampled' => 1, 'excluded' => 1)
    expect(response.parsed_body['payload'].map { |record| record['conversation']['id'] }).to eq([conversation.id])
    post "#{base}/preview", params: { condition: 'money back' }, headers: headers, as: :json
    expect(refusal).to eq([429, 'preview_rate_limit'])
  end

  it "links automations to a topic, and says when it's gone" do
    rule = { name: 'Tell billing', event_name: 'monitor_matched', monitor_id: topic.id, conditions: [],
             actions: [{ action_name: 'add_label', action_params: ['refund'] }] }
    post "/api/v1/accounts/#{account.id}/automation_rules", params: rule, headers: headers, as: :json
    expect(response.parsed_body).to include('monitor_id' => topic.id, 'monitor_name' => 'Refunds', 'monitor_availability' => 'available')
    get "/api/v1/accounts/#{account.id}/automation_rules", params: { monitor_id: topic.id }, headers: headers
    expect(response.parsed_body['payload'].pluck('name')).to eq(['Tell billing'])
    delete "#{base}/#{topic.id}", headers: headers
    post "/api/v1/accounts/#{account.id}/automation_rules", params: rule, headers: headers, as: :json
    expect(refusal).to eq([422, 'monitor_not_available'])
  end
end
