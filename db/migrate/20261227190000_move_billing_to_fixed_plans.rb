class MoveBillingToFixedPlans < ActiveRecord::Migration[7.1]
  def change
    remove_column :account_billings, :extra_seats, :integer, null: false, default: 0
    remove_column :account_billings, :seat_limit_override, :integer
    add_column :account_billings, :usage_notice_percent, :integer
    add_column :account_billings, :usage_notice_at, :datetime

    remove_index :ai_conversation_usages, :conversation_id, unique: true
    add_index :ai_conversation_usages, [:conversation_id, :created_at]
    remove_column :ai_conversation_usages, :reported_at, :datetime
  end
end
