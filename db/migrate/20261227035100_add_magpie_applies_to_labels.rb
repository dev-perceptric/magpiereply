class AddMagpieAppliesToLabels < ActiveRecord::Migration[7.1]
  def change
    add_column :labels, :magpie_applies, :boolean, null: false, default: false
  end
end
