require 'rails_helper'

RSpec.describe AgentBots::WebhookJob do
  include ActiveJob::TestHelper

  subject(:job) { described_class.perform_later(url, payload, webhook_type) }

  let(:url) { 'https://test.com' }
  let(:payload) { { name: 'test' } }
  let(:webhook_type) { :agent_bot_webhook }
  let(:retryable_error) { Webhooks::Trigger::RetryableError.new(status: 500, message: '500 Internal Server Error') }

  before do
    ActiveJob::Base.queue_adapter = :test
  end

  after do
    clear_enqueued_jobs
    clear_performed_jobs
  end

  it 'queues the job' do
    expect { job }.to have_enqueued_job(described_class)
      .with(url, payload, webhook_type)
      .on_queue('high')
  end

  it 'executes perform' do
    expect(Webhooks::Trigger).to receive(:execute).with(url, payload, webhook_type, secret: nil, delivery_id: nil)
    perform_enqueued_jobs { job }
  end

  it 'configures retry handlers for retryable errors' do
    handlers = described_class.rescue_handlers.map(&:first)

    expect(handlers).to include('Webhooks::Trigger::RetryableError')
  end

  it 'retries 3 times and handles failure after retries are exhausted' do
    allow(Webhooks::Trigger).to receive(:execute).and_raise(retryable_error)
    trigger_instance = instance_double(Webhooks::Trigger, handle_failure: true)
    allow(Webhooks::Trigger).to receive(:new).and_return(trigger_instance)
    allow(Rails.logger).to receive(:warn)

    expect(Webhooks::Trigger).to receive(:execute).exactly(3).times
    expect(trigger_instance).to receive(:handle_failure).with(instance_of(Webhooks::Trigger::RetryableError)).once
    expect(Rails.logger).to receive(:warn).with(/AgentBots::WebhookJob/).exactly(3).times

    perform_enqueued_jobs { job }
  end

  context 'when the bot cannot be reached' do
    let(:unreachable_error) { Webhooks::Trigger::UnreachableError.new(status: 502, message: '502 Bad Gateway') }

    before { allow(Webhooks::Trigger).to receive(:execute).and_raise(unreachable_error) }

    it 'keeps trying for almost two minutes, behind the replies to customers' do
      freeze_time
      job

      retries = Array.new(4) do
        perform_enqueued_jobs_once
        [enqueued_jobs.last['scheduled_at'].to_time - Time.current, enqueued_jobs.last['queue_name']]
      end

      expect(retries).to eq([[5, 'low'], [15, 'low'], [30, 'low'], [60, 'low']])
    end

    it 'handles the failure after the last retry' do
      trigger_instance = instance_double(Webhooks::Trigger)
      allow(Webhooks::Trigger).to receive(:new).and_return(trigger_instance)

      expect(trigger_instance).to receive(:handle_failure).with(unreachable_error).once

      perform_enqueued_jobs { job }
    end
  end

  def perform_enqueued_jobs_once
    job_data = enqueued_jobs.last
    clear_enqueued_jobs
    ActiveJob::Base.execute(job_data)
  end
end
