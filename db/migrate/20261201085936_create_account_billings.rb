class CreateAccountBillings < ActiveRecord::Migration[7.2]
  def change
    create_table :account_billings do |t|
      t.references :account, null: false, index: { unique: true }
      t.datetime :trial_ends_at
      t.string :plan
      t.string :interval
      t.string :stripe_customer_id, index: { unique: true }
      t.string :stripe_subscription_id
      t.string :subscription_status
      t.integer :extra_seats, null: false, default: 0
      t.datetime :current_period_start
      t.datetime :current_period_end
      t.boolean :cancel_at_period_end, null: false, default: false
      t.boolean :exempt, null: false, default: false
      t.integer :seat_limit_override
      t.timestamps
    end
  end
end
