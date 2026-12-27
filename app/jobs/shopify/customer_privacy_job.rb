# A Shopify customer asked to see or delete their data, for one account that connected the store.
#
# Deleting clears what Magpie AI kept from the store. The contact and their conversations are the team's own records
# (the customer wrote to them), so those stay, and the admins get an email with a link to delete them.
class Shopify::CustomerPrivacyJob < Shopify::PrivacyJob
  class EmailNotSetUp < StandardError; end

  def perform(account_id, topic, shop, customer)
    @account = Account.find_by(id: account_id)
    return if @account.nil?

    @shop = shop
    @customer = customer
    topic == 'customers/redact' ? redact : hand_over
  end

  private

  # Deletes before it emails, so a problem with email never holds a deletion up.
  def redact
    @account.magpie_staff_threads.find_each { |thread| thread.destroy! if thread.about_any?(conversation_ids) }
    Magpie::Memory.where(contact: contacts).destroy_all
    agent&.redact_shopify_customer(@account.id, email: email, conversation_ids: conversation_ids)
    mailer.customer_deletion(name, @shop, contacts.map(&:id))&.deliver_now
  end

  def hand_over
    held = agent&.shopify_customer_data(@account.id, email: email, conversation_ids: conversation_ids)
    held ||= { 'conversation_ids' => conversation_ids, 'lookups' => [] }
    conversations = @account.conversations.where(display_id: held['conversation_ids']).order(:display_id)
    file = Shopify::CustomerDataFile.new(name: name, shop: @shop, contacts: contacts, conversations: conversations, lookups: held['lookups'])
    mailer.customer_data(name, @shop, file.text)&.deliver_now
  end

  def mailer
    raise EmailNotSetUp, 'Set up email so admins hear about Shopify privacy requests' unless Shopify::PrivacyMailer.email_set_up?

    Shopify::PrivacyMailer.with(account: @account)
  end

  def agent
    @agent ||= Magpie::AgentClient.new if Magpie::AgentClient.configured?
  end

  def contacts
    @contacts ||= begin
      matches = []
      matches << @account.contacts.where('LOWER(contacts.email) = ?', email) if email
      matches << @account.contacts.where(phone_number: phone) if phone
      matches.reduce(:or).to_a
    end
  end

  # The agent knows a conversation by the number people see.
  def conversation_ids
    @conversation_ids ||= @account.conversations.where(contact_id: contacts.map(&:id)).order(:display_id).pluck(:display_id)
  end

  def email
    @customer['email'].to_s.strip.downcase.presence
  end

  def phone
    @customer['phone'].to_s.delete('^+0-9').presence
  end

  # How the emails name the customer: Shopify sometimes sends only their number.
  def name
    email || phone || "customer #{@customer['id']}"
  end
end
