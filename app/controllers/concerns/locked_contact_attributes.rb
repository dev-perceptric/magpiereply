# Contact fields a team locked (custom attribute definitions with widget_locked) can only be set by the team, the
# account API or a customer who passed the identity check. Visitor-facing endpoints drop the locked keys otherwise,
# so a visitor can't give themselves a plan or a tier that Magpie would believe.
module LockedContactAttributes
  extend ActiveSupport::Concern

  private

  def without_locked_attributes(custom_attributes, account:, verified:)
    return custom_attributes if custom_attributes.blank? || verified

    custom_attributes.to_h.stringify_keys.except(*locked_attribute_keys(account))
  end

  def locked_attribute_keys(account)
    account.custom_attribute_definitions.where(attribute_model: 'contact_attribute', widget_locked: true).pluck(:attribute_key)
  end
end
