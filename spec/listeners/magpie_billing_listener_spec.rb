require 'rails_helper'

RSpec.describe MagpieBillingListener do
  include ActiveJob::TestHelper

  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:inbox) { create(:inbox, account: account) }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:magpie) { create(:agent_bot, account: account, name: Magpie::AiAgent::BOT_NAME) }
  let(:teammate) { create(:user, account: account) }

  def message_created(answer: true, **attributes)
    message = create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :outgoing,
                               content_attributes: answer ? { magpie_answer: true } : {}, **attributes)
    event = Events::Base.new('message.created', Time.zone.now, message: message)
    with_modified_env(**billing_env) { described_class.instance.message_created(event) }
  end

  def counted
    AiConversationUsage.where(account: account, conversation: conversation).count
  end

  it 'counts everything Magpie answers in a conversation once for 7 days' do
    message_created(sender: magpie)
    travel(6.days) { message_created(sender: magpie) }
    expect(counted).to eq(1)

    travel(8.days) { message_created(sender: magpie) }
    expect(counted).to eq(2)
  end

  it 'does not count hand-offs, private notes, or answers from teammates and other bots' do
    message_created(sender: magpie, answer: false)
    message_created(sender: magpie, private: true)
    message_created(sender: teammate)
    message_created(sender: create(:agent_bot, account: account, name: 'Other bot'))

    expect(AiConversationUsage.count).to eq(0)
  end

  it 'emails administrators once at 80% and once at 100% of the month' do
    stub_const('Magpie::Billing::Plans::PLANS', { 'starter' => { credits: 5, staff_uses: 5, ai_budget_usd: 40 } })
    mailer = AdministratorNotifications::BillingMailer
    chats = create_list(:conversation, 6, account: account, inbox: inbox)
    percents = chats.map do |chat|
      message = create(:message, account: account, inbox: inbox, conversation: chat, message_type: :outgoing, sender: magpie,
                                 content_attributes: { magpie_answer: true })
      clear_enqueued_jobs
      with_modified_env(**billing_env) { described_class.instance.message_created(Events::Base.new('m', Time.zone.now, message: message)) }
      enqueued_jobs.select { |job| job['arguments'].first == mailer.name }.map { |job| job['arguments'].last['args'].last }
    end

    expect(percents).to eq([[], [], [], [80], [100], []])
  end

  it 'does not count anything when billing is off' do
    message = create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :outgoing, sender: magpie,
                               content_attributes: { magpie_answer: true })
    described_class.instance.message_created(Events::Base.new('message.created', Time.zone.now, message: message))

    expect(AiConversationUsage.count).to eq(0)
  end
end
