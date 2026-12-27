class AddSettingsToAgentBotInboxes < ActiveRecord::Migration[7.1]
  def change
    add_column :agent_bot_inboxes, :settings, :jsonb, null: false, default: {}
  end
end
