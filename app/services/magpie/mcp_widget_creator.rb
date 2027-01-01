# Makes a website chat widget for the person who connected an AI app, with Magpie in Draft. AI apps try again when an
# answer takes too long, so a website that already has a widget in this account gives back that one.
class Magpie::McpWidgetCreator
  WEB_SCHEMES = %w[http https].freeze
  HEX_COLOR = /\A#\h{6}\z/

  # Its message is a sentence for the person.
  class InvalidInput < StandardError; end

  def initialize(account:, user:, attributes:)
    @account = account
    @user = user
    @attributes = attributes.to_h.symbolize_keys.transform_values { |value| value.to_s.strip.presence }
  end

  def perform
    check_input
    created = false
    # The lock makes a second request wait until it can see the widget the first one made.
    inbox = @account.with_lock do
      existing_inbox || create_inbox.tap { created = true }
    end
    # Turning Draft on calls the agent service, so it waits until the lock is gone.
    turn_on_draft(inbox)
    { inbox: inbox, created: created, magpie_mode: magpie_link(inbox)&.settings&.dig('mode') }
  end

  private

  def check_input
    website = parse_address(@attributes[:website_url])
    raise InvalidInput, I18n.t('magpie.mcp.website_invalid') unless website&.host.present? && WEB_SCHEMES.include?(website.normalized_scheme)
    raise InvalidInput, I18n.t('magpie.mcp.color_invalid') unless color.match?(HEX_COLOR)
  end

  def color
    @attributes[:color] || Channel::WebWidget::DEFAULT_COLOR
  end

  def parse_address(address)
    Addressable::URI.parse(address)
  rescue Addressable::URI::InvalidURIError
    nil
  end

  def existing_inbox
    website = website_key(@attributes[:website_url])
    widgets = @account.web_widgets.joins(:inbox).order(:id).pluck(Inbox.arel_table[:id], :website_url)
    inbox_id, = widgets.find { |_id, address| website_key(address) == website }
    @account.inboxes.find(inbox_id) if inbox_id
  end

  # What makes two addresses the same website to a person: http and https don't matter, and neither does what comes
  # after ? or #. The dashboard takes an address without https://.
  def website_key(address)
    address = address.strip
    website = parse_address(address.include?('://') ? address : "https://#{address}")
    [website.normalized_host, website.normalized_port, website.normalized_path.chomp('/')] if website
  end

  def create_inbox
    channel = @account.web_widgets.create!(
      website_url: @attributes[:website_url], widget_color: color,
      welcome_title: @attributes[:welcome_title], welcome_tagline: @attributes[:welcome_tagline]
    )
    name = @attributes[:name] || parse_address(channel.website_url).host.downcase
    inbox = @account.inboxes.create!(name: name, channel: channel)
    # The dashboard asks who works in a new inbox. Only members hear about its new chats.
    inbox.inbox_members.create!(user: @user)
    inbox
  end

  # The widget stays when the agent service can't be reached. The next call for the same website turns Draft on.
  def turn_on_draft(inbox)
    # Magpie already works here in the mode the team chose, or the team has another bot answering.
    return if magpie_link(inbox) || inbox.external_bot_active?

    Magpie::McpAccountConnector.new(account: @account, user: @user).perform do |ai_agent|
      # A request we waited for may have turned it on.
      ai_agent.update_inbox(inbox, { mode: 'draft' }) unless magpie_link(inbox)
    end
  rescue Magpie::AgentClient::Error => e
    Rails.logger.warn "[Magpie::McpWidgetCreator] Draft isn't on yet for inbox #{inbox.id}: #{e.message}"
  end

  # Reloads, because another request may have made the link.
  def magpie_link(inbox)
    link = inbox.reload_agent_bot_inbox
    link if Magpie::AiAgent.bot_of?(@account, link&.agent_bot)
  end
end
