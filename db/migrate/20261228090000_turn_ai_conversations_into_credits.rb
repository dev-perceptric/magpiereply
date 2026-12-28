class TurnAiConversationsIntoCredits < ActiveRecord::Migration[7.1]
  def change
    change_table :ai_conversation_usages, bulk: true do |t|
      t.string :kind, null: false, default: 'chat'
      t.integer :credits, null: false, default: 1
      t.integer :bought_credits, null: false, default: 0
    end
    add_column :account_billings, :bought_credits, :integer, null: false, default: 0

    create_table :credit_purchases do |t|
      t.references :account, null: false, index: true
      t.string :stripe_checkout_session_id, null: false, index: { unique: true }
      t.integer :credits, null: false
      t.timestamps
    end
  end
end
