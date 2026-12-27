require 'rails_helper'

# Questions Magpie missed in one conversation, for anyone who can open it.
RSpec.describe 'AI Agent gaps', type: :request do
  let(:account) { create(:account) }
  let(:teammate) { create(:user, account: account, role: :agent, name: 'Ana') }
  let(:stranger) { create(:user, account: account, role: :agent) }
  let(:conversation) { create(:conversation, account: account) }
  let(:env) { { MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:internal) { "http://agent-api:8080/internal/accounts/#{account.id}/conversations/#{conversation.display_id}/gaps" }
  let(:magpie) { create(:agent_bot, account: account, name: Magpie::AiAgent::BOT_NAME) }

  before { create(:inbox_member, user: teammate, inbox: conversation.inbox) }

  def call(method, path = '', body = {}, user: teammate)
    with_modified_env(**env) do
      public_send(method, "/api/v1/accounts/#{account.id}/ai_agent/gaps#{path}?conversation_id=#{conversation.display_id}",
                  params: body.presence, headers: user.create_new_auth_token, as: :json)
    end
  end

  def message(type, content, sender: nil, **rest)
    create(:message, account: account, inbox: conversation.inbox, conversation: conversation,
                     message_type: type, content: content, sender: sender, **rest)
  end

  it 'lists them only for people who can open the conversation' do
    gaps = { 'gaps' => [{ 'id' => 2, 'question' => 'Refunds?' }] }
    stub_request(:get, internal).to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: gaps.to_json)
    call(:get)
    expect(response.parsed_body).to eq(gaps)

    call(:get, user: stranger)
    expect(response).to have_http_status(:unauthorized)
  end

  it "sends a suggestion under the teammate's own name" do
    sent = stub_request(:post, "#{internal}/2/suggest").with(body: { question: 'Refunds?', answer: '30 days.', by: 'Ana' }).to_return(status: 204)
    call(:post, '/2/suggest', { question: 'Refunds?', answer: '30 days.', by: 'The boss' })
    expect(response).to have_http_status(:no_content)
    expect(sent).to have_been_requested
  end

  it 'dismisses one' do
    dismissed = stub_request(:post, "#{internal}/2/dismiss").to_return(status: 204)
    call(:post, '/2/dismiss')
    expect(dismissed).to have_been_requested
    call(:post, '/2/dismiss', user: stranger)
    expect(response).to have_http_status(:unauthorized)
    expect(dismissed).to have_been_requested.once
  end

  it "reports a wrong answer with the customer's question before it" do
    message(:incoming, 'Do you gift wrap?')
    wrong = message(:outgoing, 'It is free.', sender: magpie)
    message(:incoming, 'Great, thanks')
    sent = stub_request(:post, internal).with(body: { question: 'Do you gift wrap?', reply: 'It is free.' }).to_return(status: 204)
    call(:post, '', { message_id: wrong.id })
    expect(response).to have_http_status(:no_content)
    expect(sent).to have_been_requested
  end

  it "refuses a teammate's message and a private note" do
    by_person = message(:outgoing, 'It is free.', sender: teammate)
    note = message(:outgoing, 'It is free.', sender: magpie, private: true)
    call(:post, '', { message_id: by_person.id })
    expect(response).to have_http_status(:unprocessable_entity)
    call(:post, '', { message_id: note.id })
    expect(response).to have_http_status(:not_found)
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end
end
