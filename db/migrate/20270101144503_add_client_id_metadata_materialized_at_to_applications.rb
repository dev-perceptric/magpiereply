class AddClientIdMetadataMaterializedAtToApplications < ActiveRecord::Migration[7.2]
  def change
    add_column :oauth_applications, :client_id_metadata_materialized_at, :datetime, null: true
  end
end
