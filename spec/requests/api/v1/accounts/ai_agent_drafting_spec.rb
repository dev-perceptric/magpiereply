require 'rails_helper'

RSpec.describe 'AI Agent drafting', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account, display_name: 'Priya Shah', email: 'priya@example.com') }
  let(:agent) { create(:user, account: account, role: :agent, email: 'sam@example.com') }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/ai" }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:working) { { set: { id: 12, status: 'working' } } }

  def call(method, path, body = nil, user: admin)
    with_modified_env(**env) { public_send(method, "#{base}#{path}", params: body, headers: user.create_new_auth_token, as: :json) }
  end

  def agent_answers(method, path, status: 200, body: {})
    stub_request(method, "#{internal}#{path}").to_return(status: status, headers: json, body: body.to_json)
  end

  describe 'reading change sets' do
    it 'passes usage, the list and one set through' do
      agent_answers(:get, '/usage', body: { requests_used: 3 })
      agent_answers(:get, '/sets', body: { sets: [{ id: 12 }] })
      agent_answers(:get, '/sets/12', body: { set: { id: 12 }, changes: [] })

      call(:get, '/change_sets/usage')
      expect(response.parsed_body).to eq('requests_used' => 3)
      call(:get, '/change_sets')
      expect(response.parsed_body).to eq('sets' => [{ 'id' => 12 }])
      call(:get, '/change_sets/12')
      expect(response.parsed_body).to eq('set' => { 'id' => 12 }, 'changes' => [])
    end

    it 'refuses an agent who is not an administrator' do
      call(:get, '/change_sets', user: agent)

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'pasting an answer from an AI app' do
    let(:steps) { [{ id: 's1', kind: 'instruction', text: 'Ask why.' }] }
    let(:changes) { [{ section: 'procedures', op: 'add', value: { title: 'Returns', steps: steps } }] }

    it 'passes the changes through whole, with who pasted them' do
      paste = agent_answers(:post, '/sets/paste', status: 201, body: { set: { id: 12 }, saved: 1, dropped: 0 })
              .with(body: { note: 'Returns', changes: changes, by: 'Priya Shah' })
      call(:post, '/change_sets/paste', { note: ' Returns ', changes: changes })

      expect(paste).to have_been_requested.once
      expect(response).to have_http_status(:created)
      expect(response.parsed_body['saved']).to eq(1)
    end

    it 'refuses bad input and agents who are not administrators' do
      [{ note: '', changes: changes }, { note: 'a' * 301, changes: changes }, { note: 'Returns' }, { note: 'Returns', changes: [] },
       { note: 'Returns', changes: 'x' }, { note: 'Returns', changes: ['x'] }, { note: 'Returns', changes: changes * 51 }].each do |body|
        call(:post, '/change_sets/paste', body)

        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body['error']).to be_present
      end
      call(:post, '/change_sets/paste', { note: 'Returns', changes: changes }, user: agent)
      expect(response).to have_http_status(:unauthorized)
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end
  end

  describe 'Ask AI' do
    it "passes the words and the user's name and answers 202 with the set" do
      ask = agent_answers(:post, '/ask', status: 202, body: working)
            .with(body: { request: 'Be shorter', page: 'guidance', turn_id: 7, by: 'Priya Shah' })
      call(:post, '/ask', { request: 'Be shorter', page: 'guidance', turn_id: 7 })

      expect(ask).to have_been_requested.once
      expect(response).to have_http_status(:accepted)
      expect(response.parsed_body).to eq('set' => { 'id' => 12, 'status' => 'working' })
    end

    it 'cuts a long name the way the agent counts it' do
      admin.update!(display_name: "a#{'😀' * 60}")
      ask = agent_answers(:post, '/ask', status: 202, body: working).with(body: hash_including(by: "a#{'😀' * 49}"))
      call(:post, '/ask', { request: 'Be shorter' })

      expect(ask).to have_been_requested.once
    end

    it 'refuses bad input before calling the agent' do
      [{ request: '' }, { request: 'a' * 1_001 }, { request: '😀' * 501 }, { request: %w[a b] }, { request: 'Hi', page: 'tools' },
       { request: 'Hi', turn_id: 'x' }].each do |body|
        call(:post, '/ask', body)

        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body['error']).to be_present
      end
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end

    it "passes the limit and a missing turn on with the agent's sentence" do
      agent_answers(:post, '/ask', status: 429, body: { error: "You've used this month's 100 AI requests." })
      call(:post, '/ask', { request: 'Hi' })
      expect(response).to have_http_status(:too_many_requests)
      expect(response.parsed_body['error']).to eq("You've used this month's 100 AI requests.")

      agent_answers(:post, '/ask', status: 404, body: { error: "That turn isn't there anymore." })
      call(:post, '/ask', { request: 'Hi', turn_id: 7 })
      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body['error']).to eq("That turn isn't there anymore.")
    end
  end

  describe 'Draft with AI and Build my agent' do
    let(:past) { [{ id: 5, messages: [{ role: 'agent', content: 'Hello' }] }] }
    let(:reader) { instance_double(Magpie::PastConversations, recent: past) }

    before { allow(Magpie::PastConversations).to receive(:new).with(account).and_return(reader) }

    it 'sends conversations only when asked' do
      without = agent_answers(:post, '/draft', status: 202, body: working)
                .with(body: { section: 'glossary', instructions: '', conversations: [], by: 'Priya Shah' })
      call(:post, '/ai_drafts', { section: 'glossary', include_conversations: false })
      expect(without).to have_been_requested.once
      expect(reader).not_to have_received(:recent)

      with = agent_answers(:post, '/draft', status: 202, body: working)
             .with(body: { section: 'glossary', instructions: 'Plan names', conversations: past, by: 'Priya Shah' })
      call(:post, '/ai_drafts', { section: 'glossary', instructions: 'Plan names', include_conversations: true })
      expect(with).to have_been_requested.once
      expect(reader).to have_received(:recent).with(limit: 40)
      expect(response).to have_http_status(:accepted)
    end

    it 'refuses a section AI does not draft, long notes and an unclear conversations choice' do
      [{ section: 'basics', include_conversations: false }, { section: 'tools', include_conversations: false },
       { section: 'glossary', instructions: 'a' * 1_001, include_conversations: false },
       { section: 'glossary', instructions: '😀' * 501, include_conversations: false },
       { section: 'glossary', include_conversations: 'maybe' }].each do |body|
        call(:post, '/ai_drafts', body)
        expect(response).to have_http_status(:unprocessable_entity)
      end
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end
  end

  describe 'Keep and Drop' do
    let(:shown) { { set: { id: 12 }, changes: [{ id: 3, status: 'kept' }] } }

    it 'takes a kept set back out, or passes on why it stays' do
      undo = agent_answers(:post, '/sets/12/undo', body: shown).with(body: { by: 'Priya Shah' })
      call(:post, '/change_sets/12/undo')
      expect(undo).to have_been_requested.once
      expect(response).to have_http_status(:ok)

      agent_answers(:post, '/sets/12/undo', status: 409, body: { error: 'This was edited since.' })
      call(:post, '/change_sets/12/undo')
      expect(response).to have_http_status(:conflict)
      expect(response.parsed_body['error']).to eq('This was edited since.')
    end

    it 'keeps a change as drafted' do
      keep = agent_answers(:post, '/changes/3/keep', body: shown).with(body: { section: 'procedures', by: 'Priya Shah' })
      call(:post, '/changes/3/keep', { section: 'procedures' })

      expect(keep).to have_been_requested.once
      expect(response.parsed_body['changes']).to eq([{ 'id' => 3, 'status' => 'kept' }])
    end

    it 'passes the section and an edited value' do
      value = { category: 'other', title: 'Shipping', text: '2 days', links: [{ kind: 'priority', target: 'p1' }],
                observation_ids: [], labels: ['vip'] }
      keep = agent_answers(:post, '/changes/3/keep', body: shown).with(body: { section: 'guidance', value: value, by: 'Priya Shah' })
      call(:post, '/changes/3/keep', { section: 'guidance', value: value })

      expect(keep).to have_been_requested.once
    end

    it "refuses an unknown section, a value key outside the section's map and any value for a procedure" do
      [{ section: 'tools' }, { section: 'agent', value: { persona: 'Kind', tool_review: false } }, { section: 'procedures', value: { title: 'x' } },
       { section: 'guidance', value: 'text' }].each do |body|
        call(:post, '/changes/3/keep', body)
        expect(response).to have_http_status(:unprocessable_entity)
      end
      expect(a_request(:any, /agent-api/)).not_to have_been_made
    end

    it "passes a 404 and a 409 on with the agent's sentence" do
      agent_answers(:post, '/changes/3/keep', status: 404, body: { error: "That draft isn't there anymore." })
      call(:post, '/changes/3/keep', { section: 'guidance' })
      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body['error']).to eq("That draft isn't there anymore.")

      agent_answers(:post, '/changes/3/keep', status: 409, body: { error: 'This changed after the draft was made.' })
      call(:post, '/changes/3/keep', { section: 'guidance' })
      expect(response).to have_http_status(:conflict)
    end

    it 'drops a change, and keeps or drops a whole set' do
      { '/changes/3/drop' => '/changes/3/drop', '/change_sets/12/keep' => '/sets/12/keep', '/change_sets/12/drop' => '/sets/12/drop' }
        .each do |path, internal_path|
        sent = agent_answers(:post, internal_path, body: shown).with(body: { by: 'Priya Shah' })
        call(:post, path)
        expect(sent).to have_been_requested.once
        expect(response).to have_http_status(:ok)
      end
    end
  end
end
