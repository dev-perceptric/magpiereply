class CreateAiConversationUsages < ActiveRecord::Migration[7.2]
  def change
    create_table :ai_conversation_usages do |t|
      t.references :account, null: false, index: false
      t.references :conversation, null: false, index: { unique: true }
      t.datetime :reported_at
      t.timestamps
    end
    add_index :ai_conversation_usages, [:account_id, :created_at]
  end
end
