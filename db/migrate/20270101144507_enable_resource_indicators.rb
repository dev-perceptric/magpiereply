class EnableResourceIndicators < ActiveRecord::Migration[7.2]
  def change
    add_column :oauth_access_grants, :resource, :text, null: true
    add_column :oauth_access_tokens, :resource, :text, null: true
  end
end
