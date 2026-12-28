class AddTrialNoticesToAccountBillings < ActiveRecord::Migration[7.2]
  def change
    add_column :account_billings, :trial_ending_notice_at, :datetime
    add_column :account_billings, :trial_ended_notice_at, :datetime
  end
end
