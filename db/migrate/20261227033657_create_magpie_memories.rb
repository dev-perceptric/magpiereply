class CreateMagpieMemories < ActiveRecord::Migration[7.1]
  def change
    create_table :magpie_memories do |t|
      t.references :account, null: false
      t.references :contact, null: false
      t.string :content, null: false
      t.timestamps
    end
  end
end
