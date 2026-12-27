namespace :magpiereply do
  namespace :billing do
    desc 'Give every account without a billing record a trial (run once when billing is turned on, see docs/billing.md)'
    task start_trials: :environment do
      abort 'Set BILLING_STRIPE_SECRET_KEY first.' unless Magpie::Billing.enabled?

      trial_ends_at = Magpie::Billing::TRIAL_DAYS.days.from_now
      started = 0
      Account.where.missing(:billing).find_each do |account|
        account.create_billing!(trial_ends_at: trial_ends_at)
        started += 1
      end
      puts "Started #{started} trials, ending #{trial_ends_at.to_date}."
    end

    desc "Send every account's plan to the agent service (run after billing is turned off, see docs/billing.md)"
    task sync_agent_plans: :environment do
      Account.find_each { |account| Magpie::Billing::SyncAgentPlanJob.perform_later(account) }
    end
  end
end
