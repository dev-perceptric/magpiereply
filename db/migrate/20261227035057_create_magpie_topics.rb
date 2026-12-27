class CreateMagpieTopics < ActiveRecord::Migration[7.1]
  def change
    create_table :magpie_topics do |t|
      t.references :account, null: false
      t.string :name, null: false
      t.string :condition, null: false
      t.string :icon, null: false
      t.string :icon_color, null: false
      t.string :slack_channel_id
      t.datetime :paused_at
      # Goes up when the description changes or the topic is paused or resumed, so older work stops.
      t.integer :version, null: false, default: 0
      t.datetime :covered_from, null: false
      t.datetime :looked_back_at
      t.jsonb :gaps, null: false, default: []
      t.string :error_code
      t.timestamps
    end
    create_matches
    create_chat_checks
  end

  private

  def create_matches
    create_table :magpie_topic_matches do |t|
      t.references :topic, null: false, index: false
      t.references :conversation, null: false
      t.timestamps
      t.index [:topic_id, :conversation_id], unique: true
    end
  end

  def create_chat_checks
    create_table :magpie_chat_checks do |t|
      t.references :account, null: false
      t.references :conversation, null: false, index: { unique: true }
      t.bigint :last_message_id
      t.timestamps
    end
  end
end
