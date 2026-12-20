# Keeps the account's labels in step with the ones Magpie applies, after a publish or a rollback.
module AiAgentLabelSync
  private

  def sync_labels_after_release(sections)
    guidance = Array(sections).include?('guidance') ? live_guidance_items : []
    Magpie::LabelDefinitions.new(Current.account).sync(guidance)
  end

  def live_guidance_items
    train_client.train_section(Current.account.id, 'guidance').dig('live', 'value', 'items')
  end
end
