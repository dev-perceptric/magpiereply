json.payload do
  json.partial! 'api/v1/models/contact', formats: [:json], resource: @contact, with_contact_inboxes: @include_contact_inboxes
  json.magpie_memories @contact.magpie_memories.newest.pluck(:content) if Current.account.magpie_remembers_customers
end
