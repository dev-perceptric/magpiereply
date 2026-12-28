require 'rails_helper'

RSpec.describe Magpie::Billing::TrialNoticesJob do
  include ActiveJob::TestHelper

  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { create(:account) }

  def trial(ends_at, **attributes)
    AccountBilling.create!(account: account, trial_ends_at: ends_at, **attributes)
  end

  # The emails one run sends, such as ["trial_ending"].
  def run_job(env = billing_env)
    clear_enqueued_jobs
    with_modified_env(**env) { described_class.perform_now }
    enqueued_jobs.select { |job| job['arguments'].first == AdministratorNotifications::BillingMailer.name }.map { |job| job['arguments'].second }
  end

  it 'writes once three days before the end and once after it' do
    trial(4.days.from_now)
    expect(run_job).to eq([])

    travel(1.day + 1.hour) do
      expect(run_job).to eq(['trial_ending'])
      expect(run_job).to eq([])
    end
    travel(4.days + 1.minute) do
      expect(run_job).to eq(['trial_ended'])
      expect(run_job).to eq([])
    end
  end

  it 'leaves trials that ended long ago alone' do
    trial(3.days.ago)

    expect(run_job).to eq([])
  end

  it 'sends nothing while billing is off' do
    trial(1.day.from_now)

    expect(run_job(BILLING_STRIPE_SECRET_KEY: nil)).to eq([])
  end

  it 'waits for an existing account to get its trial' do
    billing = trial(nil)
    expect(run_job).to eq([])

    billing.update!(trial_ends_at: 14.days.from_now)
    expect(run_job).to eq([])
    travel(11.days + 1.hour) { expect(run_job).to eq(['trial_ending']) }
  end

  it 'never writes to a team that picked a plan, even one it canceled' do
    billing = trial(1.day.from_now, stripe_subscription_id: 'sub_1', subscription_status: 'trialing', plan: 'growth', interval: 'month')
    expect(run_job).to eq([])

    billing.update!(subscription_status: 'canceled', trial_ends_at: 1.hour.ago)
    expect(run_job).to eq([])
  end

  it 'never writes to a free, suspended or leaving account' do
    billing = trial(1.day.from_now, exempt: true)
    expect(run_job).to eq([])

    billing.update!(exempt: false)
    account.update!(status: :suspended)
    expect(run_job).to eq([])

    account.update!(status: :active, custom_attributes: { marked_for_deletion_at: 7.days.from_now.iso8601 })
    expect(run_job).to eq([])

    account.update!(custom_attributes: {})
    expect(run_job).to eq(['trial_ending'])
  end

  it 'sends one email when two workers find the same trial' do
    billing = trial(1.day.from_now)
    other_worker = AccountBilling.find(billing.id)
    job = described_class.new

    expect(job.send(:claim, billing, :trial_ending)).to be_truthy
    expect(job.send(:claim, other_worker, :trial_ending)).to be_falsey
  end

  it 'stops when a plan is picked after the trial was found' do
    billing = trial(1.day.from_now)
    found = AccountBilling.find(billing.id)
    billing.update!(stripe_subscription_id: 'sub_1', subscription_status: 'trialing')

    expect(described_class.new.send(:claim, found, :trial_ending)).to be_falsey
  end

  it 'starts over for a longer trial, and not when the same day is saved again' do
    billing = trial(Time.current.beginning_of_day + 2.days + 9.hours)
    expect(run_job).to eq(['trial_ending'])

    billing.reload.update!(trial_ends_at: billing.trial_ends_at.end_of_day)
    expect(run_job).to eq([])

    billing.update!(trial_ends_at: 10.days.from_now)
    travel(8.days) { expect(run_job).to eq(['trial_ending']) }
  end
end
