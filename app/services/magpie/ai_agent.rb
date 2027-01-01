# Turns Magpie AI on or off for an account, and sets each channel's mode from the AI Agent tab.
#
# Turning it on the first time creates the account's "Magpie AI" agent bot, connects it to the agent service,
# points the bot's webhook at the address the service hands back and adds the "Magpie" dashboard app (the drafts
# side panel). Each save then attaches the bot to exactly the chosen inboxes and tells the service which ones it
# works in. Magpie only writes drafts: a person sends every reply.
class Magpie::AiAgent
  BOT_NAME = 'Magpie AI'.freeze
  PANEL_TITLE = 'Magpie'.freeze
  # Longer than connecting can take, so the lock only runs out when a process dies.
  CONNECT_LOCK_TIMEOUT = 1.minute

  def initialize(account:, user:, client: Magpie::AgentClient.new)
    @account = account
    @user = user
    @client = client
  end

  # Whether this is the account's own Magpie bot, for the endpoints only it may use.
  def self.bot_of?(account, bot)
    bot.is_a?(AgentBot) && bot.account_id == account.id && bot.name == BOT_NAME
  end

  # Makes the bot and tells the agent service about it, once. While another request is doing that, it raises
  # AgentClient::Error, so the person tries again in a minute.
  def ensure_connected
    return if connected?

    key = format(Redis::Alfred::MAGPIE_CONNECT_KEY, account_id: @account.id)
    locked = Redis::LockManager.new.with_lock(key, CONNECT_LOCK_TIMEOUT) do
      # The other request may have finished in between, and the query cache wouldn't show its bot.
      AgentBot.uncached { connect unless connected? }
    end
    raise Magpie::AgentClient::Error, 'Magpie is already being connected' unless locked
  end

  def state
    remote = @client.state(@account.id)
    inbox_ids = @account.inboxes.pluck(:id)
    {
      available: true,
      connected: remote['connected'] && bot.present?,
      enabled: remote['connected'] && remote['mode'] != 'off' && bot.present?,
      mode: remote['mode'],
      inbox_ids: remote['inbox_ids'] & inbox_ids,
      reads_voice_notes: remote['reads_voice_notes'] == true,
      inboxes: Array(remote['inboxes']).select { |inbox| inbox_ids.include?(inbox['inbox_id']) }
    }
  end

  # mode is draft (a person sends every reply) or auto (Magpie sends what passes its checks). The agent service
  # refuses auto until the team's replay test passes, and that refusal reaches the person as Rejected.
  def update(enabled:, inbox_ids:, mode: 'draft')
    inbox_ids = @account.inboxes.where(id: inbox_ids).pluck(:id)
    ensure_connected

    chosen = enabled ? inbox_ids : []
    @client.update(@account.id, mode: enabled ? mode : 'off', inbox_ids: chosen)
    attach_bot(chosen)
    state.tap { |current| copy_settings(current[:inboxes]) }
  end

  # Off, Draft or Auto for one channel, and how Magpie works there. The first channel turned on connects the account.
  # Without a mode only the agent service has something to change.
  def update_inbox(inbox, changes)
    ensure_connected if changes[:mode]
    result = @client.update_inbox(@account.id, inbox.id, changes)
    if changes[:mode] == 'off'
      AgentBotInbox.where(account: @account, agent_bot: bot, inbox: inbox).destroy_all
    elsif changes[:mode]
      attach_to(inbox)
    end
    copy_settings([result])
    result
  end

  private

  def connected?
    bot.present? && @client.state(@account.id)['connected']
  end

  def bot
    @bot ||= @account.agent_bots.find_by(name: BOT_NAME)
  end

  def connect
    @bot = bot || @account.agent_bots.create!(
      name: BOT_NAME, description: I18n.t('magpie.ai_agent.bot_description'), bot_type: :webhook, outgoing_url: ''
    )
    addresses = @client.connect(@account.id, name: @account.name, bot: @bot, plan: Magpie::Billing.agent_plan(@account))
    @bot.update!(outgoing_url: addresses['hook_url'])
    save_panel(addresses['panel_url'])
  end

  def save_panel(url)
    panel = @account.dashboard_apps.find_or_initialize_by(title: PANEL_TITLE)
    panel.update!(content: [{ type: 'frame', url: url }], user: panel.user || @user)
  end

  def attach_bot(inbox_ids)
    AgentBotInbox.where(account: @account, agent_bot: bot).where.not(inbox_id: inbox_ids).destroy_all
    @account.inboxes.where(id: inbox_ids).find_each { |inbox| attach_to(inbox) }
  end

  def copy_settings(rows)
    links = AgentBotInbox.where(account: @account, agent_bot: bot).index_by(&:inbox_id)
    rows.each do |row|
      link = links[row['inbox_id']]
      Magpie::ChannelSettings.copy(link, row) if link
    end
  end

  def attach_to(inbox)
    agent_bot_inbox = inbox.agent_bot_inbox || AgentBotInbox.new(inbox: inbox)
    agent_bot_inbox.update!(agent_bot: bot, status: :active)
  end
end
