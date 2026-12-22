# Tells an account's admins what a Shopify customer asked for. The customer's file goes to them, and never back to
# Shopify: they know the customer, and Shopify asks for it that way.
class Shopify::PrivacyMailer < ApplicationMailer
  FILE_NAME = 'customer-data.txt'.freeze

  # text is nil when there was nothing to hand over.
  def customer_data(customer, shop, text)
    attachments[FILE_NAME] = { mime_type: 'text/plain; charset=UTF-8', content: text } if text
    notify('customer_data', text ? 'found' : 'nothing', customer: customer, shop: shop)
  end

  def customer_deletion(customer, shop, contact_ids)
    links = contact_ids.map { |id| "#{ENV.fetch('FRONTEND_URL', nil)}/app/accounts/#{params[:account].id}/contacts/#{id}" }
    notify('customer_deletion', links.any? ? 'found' : 'nothing', customer: customer, shop: shop, links: links.join("\n"))
  end

  private

  def notify(email, body, details)
    admins = params[:account].administrators.pluck(:email)
    return if admins.empty?

    message = I18n.t("magpie.shopify_privacy.#{email}.#{body}", **details)
    mail(to: admins, subject: I18n.t("magpie.shopify_privacy.#{email}.subject")) { |format| format.text { render plain: message, layout: false } }
  end
end
