# Keeps the account's labels in step with the ones Magpie applies, after a publish or a rollback.
module AiAgentLabelSync
  private

  # Every release syncs, so labels added before this sync existed still appear once the team publishes anything.
  # The release already happened, so a label problem is reported and never fails the response.
  def sync_labels_after_release
    Magpie::LabelDefinitions.new(Current.account).sync_live(train_client)
  rescue StandardError => e
    ChatwootExceptionTracker.new(e, account: Current.account).capture_exception
    Rails.logger.error("Magpie label sync failed for account #{Current.account.id}: #{e.class}: #{e.message}")
  end
end
