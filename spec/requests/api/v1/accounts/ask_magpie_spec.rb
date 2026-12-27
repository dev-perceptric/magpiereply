require 'rails_helper'

RSpec.describe 'Ask Magpie', type: :request do
  let(:account) { create(:account) }
  let(:person) { create(:user, account: account, role: :administrator) }
  let(:chat) { create(:conversation, account: account) }
  let(:base) { "/api/v1/accounts/#{account.id}/captain" }

  before { account.enable_features!('captain_tasks') }

  around do |example|
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run }
  end

  def send_as(user, method, path, params = {})
    public_send(method, "#{base}/#{path}", params: params, headers: user.create_new_auth_token, as: :json)
  end

  def start(user = person)
    send_as(user, :post, 'copilot_threads', { message: 'Summarize this', conversation_id: chat.display_id })
    response.parsed_body['id']
  end

  it 'starts a thread, saves the question and queues the answer' do
    id = nil
    expect { id = start }.to have_enqueued_job(Magpie::StaffAnswerJob)
    send_as(person, :get, "copilot_threads/#{id}/copilot_messages")
    expect(response.parsed_body['meta']['total_count']).to eq(1)
    line = response.parsed_body['payload'].first
    expect(line).to include('message_type' => 'user', 'copilot_thread' => { 'id' => id })
    expect(line['message']).to include('content' => 'Summarize this')
    expect(line['message']).not_to have_key('chats')
  end

  it "keeps a person's threads to themselves" do
    id = start
    colleague = create(:user, account: account, role: :administrator)
    send_as(colleague, :get, 'copilot_threads')
    expect(response.parsed_body['payload']).to eq([])
    send_as(colleague, :get, "copilot_threads/#{id}/copilot_messages")
    expect(response).to have_http_status(:not_found)
  end

  it 'refuses a chat the person cannot open, and an empty question' do
    start(create(:user, account: account, role: :agent))
    expect(response).to have_http_status(:unauthorized)
    send_as(person, :post, 'copilot_threads', { message: ' ' })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(Magpie::StaffThread.count).to eq(0)
  end

  it 'takes one question at a time, and the next one after Stop' do
    id = start
    send_as(person, :post, "copilot_threads/#{id}/copilot_messages", { message: 'And?' })
    expect(response).to have_http_status(:unprocessable_entity)
    send_as(person, :post, "copilot_threads/#{id}/stop")
    send_as(person, :post, "copilot_threads/#{id}/copilot_messages", { message: 'And?' })
    expect(response).to have_http_status(:ok)
  end

  describe 'a decision on a change' do
    let(:thread) { Magpie::StaffThread.create!(account: account, user: person, title: 'Tidy') }
    let(:card) do
      message = Magpie::StaffChange.card([chat], { 'action' => 'set_priority', 'priority' => 'high' }, person)
      thread.messages.create!(message_type: :assistant_approval, message: message)
    end

    it 'queues the change when the person approves, once' do
      expect { send_as(person, :post, "copilot_runs/#{card.id}/approve") }.to have_enqueued_job(Magpie::StaffChangeJob)
      expect(response.parsed_body.dig('message', 'approval', 'status')).to eq('approved')
      expect { send_as(person, :post, "copilot_runs/#{card.id}/approve") }.not_to have_enqueued_job(Magpie::StaffChangeJob)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body.dig('message', 'message', 'approval', 'status')).to eq('approved')
    end

    it "can't be approved by someone else" do
      send_as(create(:user, account: account, role: :administrator), :post, "copilot_runs/#{card.id}/approve")
      expect(response).to have_http_status(:not_found)
    end

    it 'lapses when the person asks something else' do
      card
      send_as(person, :post, "copilot_threads/#{thread.id}/copilot_messages", { message: 'Never mind' })
      expect(card.reload.message.dig('approval', 'status')).to eq('expired')
    end
  end

  it 'deletes threads after 180 days without a question' do
    old = Magpie::StaffThread.create!(account: account, user: person, title: 'Old', updated_at: 181.days.ago)
    kept = Magpie::StaffThread.create!(account: account, user: person, title: 'New')
    Magpie::RemoveOldStaffThreadsJob.perform_now
    expect(Magpie::StaffThread.where(id: [old.id, kept.id])).to contain_exactly(kept)
  end
end
