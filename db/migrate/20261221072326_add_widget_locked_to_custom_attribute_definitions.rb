class AddWidgetLockedToCustomAttributeDefinitions < ActiveRecord::Migration[7.2]
  def change
    add_column :custom_attribute_definitions, :widget_locked, :boolean, default: false, null: false
  end
end
