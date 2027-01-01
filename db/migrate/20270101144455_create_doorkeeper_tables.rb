class CreateDoorkeeperTables < ActiveRecord::Migration[7.2]
  def change
    create_applications
    create_access_grants
    create_access_tokens

    add_foreign_key :oauth_access_grants, :oauth_applications, column: :application_id
    add_foreign_key :oauth_access_grants, :users, column: :resource_owner_id
    add_foreign_key :oauth_access_tokens, :oauth_applications, column: :application_id
    add_foreign_key :oauth_access_tokens, :users, column: :resource_owner_id
  end

  private

  def create_applications
    create_table :oauth_applications do |t|
      t.string :name, null: false
      t.string :uid, null: false, index: { unique: true }
      t.string :secret, null: false
      t.text :redirect_uri, null: false
      t.string :scopes, null: false, default: ''
      t.boolean :confidential, null: false, default: true
      t.timestamps null: false
    end
  end

  def create_access_grants
    create_table :oauth_access_grants do |t|
      t.references :resource_owner, null: false
      t.references :application, null: false
      t.string :token, null: false, index: { unique: true }
      t.integer :expires_in, null: false
      t.text :redirect_uri, null: false
      t.string :scopes, null: false, default: ''
      t.datetime :created_at, null: false
      t.datetime :revoked_at
      # The token the code was traded for, so using the code again revokes it.
      t.references :access_token
    end
  end

  def create_access_tokens
    create_table :oauth_access_tokens do |t|
      t.references :resource_owner
      t.references :application, null: false
      t.string :token, null: false, index: { unique: true }
      t.string :refresh_token, index: { unique: true }
      t.integer :expires_in
      t.string :scopes
      t.datetime :created_at, null: false
      t.datetime :revoked_at
      # The refresh token this one replaced. It's revoked when this token is first used.
      t.string :previous_refresh_token, null: false, default: ''
      t.string :refresh_token_scopes
      t.datetime :refresh_token_revoked_at
      t.index [:previous_refresh_token, :created_at], name: 'index_oauth_access_tokens_on_previous_refresh_token'
    end
  end
end
