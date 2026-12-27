require 'rails_helper'

RSpec.describe 'Conversation translation', type: :request do
  let(:account) { create(:account, locale: 'en') }
  let(:agent) { create(:user, account: account, role: :administrator, ui_settings: { locale: 'en' }) }
  let(:conversation) { create(:conversation, account: account) }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/chats/translate" }
  let(:messages_path) { "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/messages" }

  around do |example|
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run }
  end

  before do
    account.enable_features!('captain_tasks')
    account.update!(settings: account.settings.merge('auto_translate' => true, 'translation_provider' => 'captain'))
  end

  def answer(*translations)
    stub_request(:post, url).to_return(status: 200, body: { translations: translations }.to_json, headers: { 'Content-Type' => 'application/json' })
  end

  def translated(text, language)
    { text: text, language: language }
  end

  def customer_writes(text, **attributes)
    create(:message, account: account, conversation: conversation, inbox: conversation.inbox, message_type: :incoming,
                     sender: conversation.contact, content: text, **attributes)
  end

  def send_request(path, params)
    post path, params: params, headers: agent.create_new_auth_token, as: :json
  end

  describe 'reading messages' do
    def read(*messages)
      perform_enqueued_jobs(only: Magpie::TranslateMessagesJob) do
        send_request("#{messages_path}/auto_translate", { message_ids: messages.map(&:id) })
      end
    end

    it "keeps each translation in the teammate's language and learns the customer's" do
      first = customer_writes('Bonjour')
      second = customer_writes('Où est ma commande ?')
      request = answer(translated('Hello', 'fr'), translated('Where is my order?', 'fr'))

      read(first, second)

      expect(response).to have_http_status(:ok)
      expect(request.with(body: { texts: ['Bonjour', 'Où est ma commande ?'], target: 'en' })).to have_been_requested.once
      expect(first.reload).to have_attributes(content: 'Bonjour', translations: { 'en' => 'Hello' }, source_language: 'fr',
                                              translation_provider: 'captain')
      expect(second.reload.translations).to eq('en' => 'Where is my order?')
      expect(conversation.reload.additional_attributes['conversation_language']).to eq('fr')
    end

    it 'follows a customer who switches language, and ignores older messages for that' do
      older = customer_writes('Bonjour')
      newer = customer_writes('Can we speak English?')
      answer(translated('Can we speak English?', 'en'))
      read(newer)
      answer(translated('Hello', 'fr'))
      read(older)

      expect(conversation.reload.additional_attributes['conversation_language']).to eq('en')
    end

    it 'never sends private notes' do
      note = create(:message, account: account, conversation: conversation, inbox: conversation.inbox, private: true, content: 'VIP')
      request = answer(translated('VIP', 'en'))

      read(note)
      send_request("#{messages_path}/#{note.id}/translate", { target_language: 'fr' })

      expect(response).to have_http_status(:forbidden)
      expect(request).not_to have_been_requested
    end

    it 'marks the ones that could not be translated, and tries them again when asked' do
      first = customer_writes('Bonjour')
      second = customer_writes('Merci')
      answer(translated('Hello', 'fr'), nil)
      read(first, second)
      expect([first.reload.translation_failed, second.reload.translation_failed]).to eq([nil, true])

      stub_request(:post, url).to_return(status: 429, body: { error: 'close to the monthly limit' }.to_json)
      read(second)
      answer(translated('Thanks', 'fr'))
      read(second)
      expect(second.reload).to have_attributes(translation_failed: nil, translations: { 'en' => 'Thanks' })
    end

    it "draws an HTML email's translation as HTML" do
      email = customer_writes("Bonjour\n\nOù est ma commande ?", content_attributes: { email: { html_content: { full: '<p>Bonjour</p>' } } })
      answer(translated("Hello\n\nWhere is my order?", 'fr'))

      read(email)

      expect(email.reload.translations['en']).to include('<p>Hello</p>', '<p>Where is my order?</p>')
    end

    it 'is off until the team turns it on, and in a chat where it was turned off' do
      message = customer_writes('Bonjour')
      patch "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}",
            params: { auto_translate_disabled: true }, headers: agent.create_new_auth_token, as: :json
      expect(conversation.reload.additional_attributes['auto_translate_disabled']).to be(true)
      read(message)
      expect(response).to have_http_status(:forbidden)

      conversation.update!(additional_attributes: {})
      account.update!(settings: account.settings.merge('auto_translate' => false))
      read(message)
      expect(response).to have_http_status(:forbidden)
    end

    it 'refuses anything that is not a list of messages' do
      send_request("#{messages_path}/auto_translate", { message_ids: ['1 or 1=1'] })
      expect(response).to have_http_status(:unprocessable_entity)
      send_request("#{messages_path}/auto_translate", { message_ids: [] })
      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  describe 'sending a reply' do
    let(:sent) { conversation.messages.outgoing.last }

    before { conversation.update!(additional_attributes: { 'conversation_language' => 'fr' }) }

    def reply(content, **params)
      send_request(messages_path, { content: content, **params })
    end

    it "goes out in the customer's language and keeps the teammate's own words" do
      request = answer(translated('Il est en route.', 'en'))

      reply("It's on its way.", content_attributes: { in_reply_to: customer_writes('Où ?').id })

      expect(response).to have_http_status(:success)
      expect(request.with(body: { texts: ["It's on its way."], target: 'fr' })).to have_been_requested.once
      expect(sent).to have_attributes(content: 'Il est en route.', translations: { 'en' => "It's on its way." }, source_language: 'fr')
      expect(sent.in_reply_to).to be_present
    end

    it 'is not sent when it cannot be translated, until the teammate says so' do
      stub_request(:post, url).to_return(status: 503, body: { error: 'not available' }.to_json, headers: { 'Content-Type' => 'application/json' })

      expect { reply("It's on its way.") }.not_to(change { conversation.messages.count })
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body).to include('code' => 'reply_not_translated', 'error' => I18n.t('errors.auto_translate.reply_not_sent'))

      reply("It's on its way.", send_as_written: true)
      expect(response).to have_http_status(:success)
      expect(sent).to have_attributes(content: "It's on its way.", translation_failed: true, translations: nil)
    end

    it "leaves private notes, templates and forwarded emails alone, and replies in the teammate's own language" do
      request = answer(translated('non', 'en'))

      reply('Refund them', private: true)
      reply('Approved text', template_params: { name: 'hello', category: 'UTILITY', language: 'en' })
      conversation.update!(additional_attributes: { 'conversation_language' => 'en-GB' })
      reply('Hello')

      expect(request).not_to have_been_requested
      expect(conversation.messages.outgoing.pluck(:content)).to contain_exactly('Refund them', 'Approved text', 'Hello')
    end

    it "keeps a reply typed in the customer's language, and the message quoted under it" do
      quoted = "\n\n> On Monday Marie wrote:\n>\n> Où est ma commande ?"
      answer(translated('Il arrive demain.', 'en'))
      reply("It arrives tomorrow.#{quoted}")
      expect(sent).to have_attributes(content: "Il arrive demain.#{quoted}", translations: { 'en' => "It arrives tomorrow.#{quoted}" })

      answer(translated('Bonne journée !', 'fr'))
      reply('Bonne journée !')
      expect(sent.reload && conversation.messages.outgoing.last).to have_attributes(content: 'Bonne journée !', translations: nil)
    end

    it "waits for the customer's language when nobody has read it yet" do
      conversation.update!(additional_attributes: {})
      message = customer_writes('Où est ma commande ?')

      expect { reply('On its way') }.to have_enqueued_job(Magpie::TranslateMessagesJob).with(conversation, [message.id], 'en')
      expect(response).to have_http_status(:unprocessable_entity)

      message.update!(translations: { 'en' => '👍' })
      reply('On its way')
      expect(sent.content).to eq('On its way')
    end
  end

  describe 'with Google Translate' do
    let(:google) { instance_double(Integrations::GoogleTranslate::ProcessorService) }

    before do
      allow(Integrations::GoogleTranslate::CredentialsValidator).to receive(:valid?).and_return(true)
      create(:integrations_hook, :google_translate, account: account)
      account.update!(settings: account.settings.merge('translation_provider' => 'google_translate'))
      conversation.update!(additional_attributes: { 'conversation_language' => 'fr' })
      allow(Integrations::GoogleTranslate::ProcessorService).to receive(:new).and_return(google)
    end

    def google_answers(text)
      allow(google).to receive(:translate_all).and_return([Struct.new(:translated_text, :detected_language_code).new(text, 'en')])
    end

    it 'sends the translation, unless an order number was changed' do
      google_answers('La commande #1042 est partie')
      send_request(messages_path, { content: 'Order #1042 shipped' })
      expect(conversation.messages.outgoing.last).to have_attributes(content: 'La commande #1042 est partie',
                                                                     translation_provider: 'google_translate')

      google_answers('La commande n° 1042 est partie')
      send_request(messages_path, { content: 'Order #1042 shipped' })
      expect(response).to have_http_status(:unprocessable_entity)
    end
  end
end
