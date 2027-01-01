# Makes a website chat widget for the person who connected an AI app, with Magpie in Draft. AI apps try again when an
# answer takes too long, so a website that already has a widget in this account gives back that one.
class Magpie::McpWidgetCreator
  WEB_SCHEMES = %w[http https].freeze
  HEX_COLOR = /\A#\h{6}\z/
  SENTENCE = /\A[[:upper:]].*[.!?]\z/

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
    # This calls the agent service, so it waits until the lock is gone.
    { inbox: inbox, created: created, **magpie_state(inbox) }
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

  # Magpie's mode on the widget, or the sentence that says why there's none to give. The widget stays when the agent
  # service can't be reached, and the next call for the same website tries again.
  def magpie_state(inbox)
    return no_mode(I18n.t('magpie.mcp.widget_other_bot')) if magpie_link(inbox).nil? && inbox.external_bot_active?

    turn_on_draft(inbox) unless magpie_link(inbox)
    { magpie_mode: magpie_link(inbox).settings['mode'] || mode_from_agent(inbox), magpie_problem: nil }
  rescue Magpie::AgentClient::Error => e
    Rails.logger.warn "[Magpie::McpWidgetCreator] no mode for inbox #{inbox.id}: #{e.message}"
    no_mode(problem_from(e))
  end

  def no_mode(problem)
    { magpie_mode: nil, magpie_problem: problem }
  end

  # A conflict means Magpie isn't connected yet. Some refusals are codes for us, such as "invalid request".
  def problem_from(error)
    for_person = error.is_a?(Magpie::AgentClient::Rejected) && error.status != :conflict && error.message.match?(SENTENCE)
    return I18n.t('magpie.mcp.widget_no_answer') unless for_person

    I18n.t('magpie.mcp.widget_refused', reason: error.message)
  end

  def turn_on_draft(inbox)
    Magpie::McpAccountConnector.new(account: @account, user: @user).perform do |ai_agent|
      # A request we waited for may have turned it on.
      ai_agent.update_inbox(inbox, { mode: 'draft' }) unless magpie_link(inbox)
    end
  end

  # Links from before they held a copy of the mode. Only reads: saving it could undo a change a person makes meanwhile.
  def mode_from_agent(inbox)
    state = Magpie::AiAgent.new(account: @account, user: @user).state
    row = state[:inboxes].find { |channel| channel['inbox_id'] == inbox.id }
    # The agent service leaves out channels that are off, and its switch for the whole account comes first.
    row && state[:mode] != 'off' ? row['mode'] : 'off'
  end

  # Reloads, because another request may have made the link.
  def magpie_link(inbox)
    link = inbox.reload_agent_bot_inbox
    link if Magpie::AiAgent.bot_of?(@account, link&.agent_bot)
  end
end
