require 'rails_helper'

RSpec.describe Magpie::ChannelSettings do
  let(:account) { create(:account) }
  let(:inbox) do
    create(:inbox, account: account, working_hours_enabled: true, out_of_office_message: 'We are away',
                   greeting_enabled: true, greeting_message: 'Hi')
  end
  let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
  let(:settings) { { 'mode' => 'auto', 'hours' => 'anytime', 'hold_templates' => true, 'ai_label' => true } }
  let!(:link) { create(:agent_bot_inbox, inbox: inbox, agent_bot: bot, settings: settings) }
  # A Monday. The default business hours are 9:00 to 17:00.
  let(:morning) { Time.utc(2026, 12, 28, 10) }
  let(:evening) { Time.utc(2026, 12, 28, 21) }

  def holds?
    described_class.new(inbox.reload).holds_templates?
  end

  it 'keeps only what the app uses' do
    described_class.copy(link, { 'inbox_id' => inbox.id, 'max_replies' => 3, 'mode' => 'draft' })
    expect(link.reload.settings).to eq('mode' => 'draft')
  end

  it 'holds the templates inside the hours Magpie answers' do
    travel_to(evening) { expect(holds?).to be(true) }

    link.update!(settings: settings.merge('hours' => 'business_hours'))
    travel_to(evening) { expect(holds?).to be(false) }
    travel_to(morning) { expect(holds?).to be(true) }

    link.update!(settings: settings.merge('hours' => 'after_hours'))
    travel_to(evening) { expect(holds?).to be(true) }
    travel_to(morning) { expect(holds?).to be(false) }
  end

  it 'holds nothing in Draft, with the choice off, or before the settings were copied' do
    [settings.merge('mode' => 'draft'), settings.merge('hold_templates' => false), {}].each do |kept|
      link.update!(settings: kept)
      expect(holds?).to be(false)
    end
  end

  it "ignores another bot's link" do
    bot.update_column(:name, 'Order bot') # rubocop:disable Rails/SkipsModelValidations
    expect(holds?).to be(false)
  end

  describe 'a customer who writes outside business hours' do
    let(:conversation) { create(:conversation, account: account, inbox: inbox, status: :pending) }

    before { travel_to(evening) }

    def customer_writes
      create(:message, conversation: conversation, account: account, inbox: inbox, message_type: :incoming, content: 'Hello?')
    end

    it 'gets no greeting or away message while Magpie answers' do
      customer_writes
      expect(conversation.messages.template).to be_empty
    end

    it 'gets the away message when Magpie hands over' do
      customer_writes
      perform_enqueued_jobs(only: Magpie::HandoffMessagesJob) { conversation.bot_handoff! }
      expect(conversation.messages.template.map(&:content)).to eq(['We are away'])
    end

    context 'when the customer left no email' do
      let(:inbox) { create(:channel_widget, account: account).inbox.tap { |inbox| inbox.update!(enable_email_collect: true) } }

      before { conversation.contact.update!(email: nil) }

      it 'asks for one only after Magpie hands over' do
        customer_writes
        expect(conversation.messages.template).to be_empty

        perform_enqueued_jobs(only: Magpie::HandoffMessagesJob) { conversation.bot_handoff! }
        expect(conversation.messages.template.pluck(:content_type)).to eq(%w[text input_email])
      end

      it 'asks straight away when the team left the choice off' do
        link.update!(settings: settings.merge('hold_templates' => false))
        customer_writes
        expect(conversation.messages.template.pluck(:content_type)).to eq(%w[text input_email])
      end
    end

    it 'gets no away message when a teammate already answered' do
      customer_writes
      conversation.bot_handoff!
      create(:message, conversation: conversation, account: account, inbox: inbox, message_type: :outgoing, sender: create(:user, account: account))
      Magpie::HandoffMessagesJob.perform_now(conversation)
      expect(conversation.messages.template).to be_empty
    end

    it 'gets both as usual when the team left the choice off' do
      link.update!(settings: settings.merge('hold_templates' => false))
      customer_writes
      expect(conversation.messages.template.map(&:content)).to include('We are away')
      expect { conversation.bot_handoff! }.not_to have_enqueued_job(Magpie::HandoffMessagesJob)
    end
  end

  it "labels Magpie's messages in website chat, and nobody else's" do
    message = create(:message, account: account, inbox: inbox, conversation: create(:conversation, account: account, inbox: inbox),
                               message_type: :outgoing, sender: bot)
    expect(message.widget_sender_data[:ai_label]).to be(true)
    expect(message.push_event_data[:sender][:ai_label]).to be(true)

    link.update!(settings: settings.merge('ai_label' => false))
    expect(Message.find(message.id).widget_sender_data).not_to have_key(:ai_label)
  end
end
