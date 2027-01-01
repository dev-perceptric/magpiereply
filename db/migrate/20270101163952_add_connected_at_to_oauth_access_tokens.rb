class AddConnectedAtToOauthAccessTokens < ActiveRecord::Migration[7.2]
  def change
    add_column :oauth_access_tokens, :connected_at, :datetime
  end
end
