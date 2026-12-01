require 'rails_helper'

RSpec.describe MagpieBillingListener do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:inbox) { create(:inbox, account: account) }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:magpie) { create(:agent_bot, account: account, name: Magpie::AiAgent::BOT_NAME) }
  let(:teammate) { create(:user, account: account) }

  def message_created(**attributes)
    message = create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :outgoing, **attributes)
    event = Events::Base.new('message.created', Time.zone.now, message: message)
    with_modified_env(**billing_env) { described_class.instance.message_created(event) }
  end

  it 'counts a conversation once when Magpie replies in it, and reports it to Stripe' do
    expect { message_created(sender: magpie) }.to have_enqueued_job(Magpie::Billing::ReportAiConversationJob)
    expect { message_created(sender: magpie) }.not_to have_enqueued_job(Magpie::Billing::ReportAiConversationJob)

    expect(AiConversationUsage.where(account: account, conversation: conversation).count).to eq(1)
  end

  it 'does not count replies from teammates, private notes or other bots' do
    message_created(sender: teammate)
    message_created(sender: magpie, private: true)
    message_created(sender: create(:agent_bot, account: account, name: 'Other bot'))

    expect(AiConversationUsage.count).to eq(0)
  end

  it 'does not count anything when billing is off' do
    message = create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :outgoing, sender: magpie)
    described_class.instance.message_created(Events::Base.new('message.created', Time.zone.now, message: message))

    expect(AiConversationUsage.count).to eq(0)
  end
end
