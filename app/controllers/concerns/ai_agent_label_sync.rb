# Keeps the account's labels in step with the ones Magpie applies, after a publish or a rollback.
module AiAgentLabelSync
  private

  # The release already happened, so a label problem is logged and never fails the response.
  def sync_labels_after_release(sections)
    definitions = Magpie::LabelDefinitions.new(Current.account)
    definitions.sync
    definitions.sync(live_guidance_items) if Array(sections).include?('guidance')
  rescue StandardError => e
    Rails.logger.error("Magpie label sync failed: #{e.class}: #{e.message}")
  end

  def live_guidance_items
    train_client.train_section(Current.account.id, 'guidance').dig('live', 'value', 'items')
  end
end
