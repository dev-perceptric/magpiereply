# Makes sure the account has a label for everything Magpie applies, so they show in the inbox.
class Magpie::LabelDefinitions
  NEEDS_HUMAN = 'needs-human'.freeze

  def initialize(account)
    @account = account
  end

  # Existing labels are left alone, so a team's own color and description stay and dropped labels still read in old chats.
  def sync(guidance_items = [])
    titles = Array(guidance_items).select { |item| item['enabled'] }.flat_map { |item| Array(item['labels']) }
    ([NEEDS_HUMAN] + titles).uniq.each { |title| ensure_label(title) }
  end

  private

  def ensure_label(title)
    @account.labels.find_or_create_by!(title: title) do |label|
      label.show_on_sidebar = true
      label.description = I18n.t('magpie.ai_agent.label_description')
    end
  end
end
