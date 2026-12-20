namespace :magpie do
  desc 'Create the labels Magpie applies (needs-human and live guidance labels) for every account with Magpie AI turned on'
  task sync_ai_agent_labels: :environment do
    abort 'Set MAGPIE_AGENT_URL and MAGPIE_AGENT_KEY first.' unless Magpie::AgentClient.configured?

    train_client = Magpie::TrainClient.new
    accounts = Account.where(id: AgentBot.where(name: Magpie::AiAgent::BOT_NAME).select(:account_id))
    synced = 0
    accounts.find_each do |account|
      Magpie::LabelDefinitions.new(account).sync_live(train_client)
      synced += 1
    rescue StandardError => e
      ChatwootExceptionTracker.new(e, account: account).capture_exception
      Rails.logger.error("Magpie label sync failed for account #{account.id}: #{e.class}: #{e.message}")
    end
    puts "Synced labels for #{synced} of #{accounts.count} accounts."
  end
end
