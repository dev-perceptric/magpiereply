require 'rails_helper'

RSpec.describe ClaritiaDelivery do
  let(:url) { 'https://app.tryclaritia.com/api/v1/emails/send-batch' }
  let(:account) { create(:account, name: 'Tidewell') }
  let(:sent) { [] }
  let(:taken) { { data: [{ id: 'm1', status: 'queued' }] } }

  before { create(:installation_config, name: 'CLARITIA_API_KEY', value: 'clr_test') }

  def answer(status: 202, body: taken)
    stub_request(:post, url).to_return do |request|
      sent << request
      { status: status, body: body.to_json, headers: { 'Content-Type' => 'application/json' } }
    end
  end

  def sent_emails
    JSON.parse(sent.last.body)['emails']
  end

  it 'sends the app’s own emails through Claritia, with no SMTP server set' do
    answer
    with_modified_env(SMTP_ADDRESS: nil) { EmailDeliveryTestMailer.delivery_test('agent@example.com', 'Jane').deliver_now }

    expect(sent.last.headers['Authorization']).to eq('Bearer clr_test')
    expect(sent_emails.first).to include('email' => 'magpiereply', 'from_name' => 'MagpieReply', 'to' => 'agent@example.com',
                                         'subject' => 'Test email from MagpieReply support')
    expect(sent_emails.first['html']).to include('Hi Jane,')
    expect(sent_emails.first['idempotency_key']).to be_present
  end

  it 'sends sign-in emails through Claritia too' do
    answer
    Devise::Mailer.reset_password_instructions(create(:user, account: account), 'token123').deliver_now

    expect(sent_emails.first['html']).to include('token123')
  end

  it 'keeps the line breaks of a plain-text email and escapes it' do
    answer
    MagpieMailer.with(account: create(:account, name: 'Tide & Well')).verification_code('maya@example.com', '483920').deliver_now

    expect(sent_emails.first['text']).to include('483920')
    expect(sent_emails.first['html']).to include('white-space:pre-wrap').and include('Tide &amp; Well')
  end

  it 'sends each admin their own copy, with the file' do
    admins = create_list(:user, 2, :administrator, account: account)
    answer(body: { data: [{ id: 'm1' }, { id: 'm2' }] })
    Shopify::PrivacyMailer.with(account: account).customer_data('Kim', 'acme.myshopify.com', "Name: Kim\n").deliver_now

    expect(sent_emails.pluck('to')).to match_array(admins.map(&:email))
    expect(sent_emails.pluck('idempotency_key').uniq.size).to eq(2)
    expect(sent_emails.first['attachments'].first).to include('filename' => 'customer-data.txt', 'content' => Base64.strict_encode64("Name: Kim\n"))
  end

  it 'raises when Claritia refuses the call, so the job runs again' do
    answer(status: 503, body: { error: { message: 'down' } })

    expect { EmailDeliveryTestMailer.delivery_test('agent@example.com', 'Jane').deliver_now }.to raise_error(described_class::Error, /503/)
  end

  it 'raises when nobody’s copy was taken, and only then' do
    create_list(:user, 2, :administrator, account: account)
    mail = -> { Shopify::PrivacyMailer.with(account: account).customer_data('Kim', 'acme.myshopify.com', nil).deliver_now }
    refused = { error: { message: 'No sending domain' } }

    answer(body: { data: [refused, refused] })
    expect(&mail).to raise_error(described_class::Error, 'No sending domain')
    answer(body: { data: [{ id: 'm1' }, refused] })
    expect(&mail).not_to raise_error
  end

  it 'leaves replies to customers on SMTP' do
    conversation = create(:conversation, account: account)
    create(:message, account: account, conversation: conversation, message_type: 'outgoing', content: 'Hello')
    transcript = -> { ConversationReplyMailer.with(account: account).conversation_transcript(conversation, 'maya@example.com').message }

    with_modified_env(SMTP_ADDRESS: nil) { expect(transcript.call).to be_a(ActionMailer::Base::NullMail) }
    with_modified_env(SMTP_ADDRESS: 'smtp.example.com') do
      expect(transcript.call.to).to eq(['maya@example.com'])
      expect(transcript.call.delivery_method).not_to be_a(described_class)
    end
  end
end
