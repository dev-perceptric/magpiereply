# Turns Magpie AI on or off for an account, and sets each channel's mode from the AI Agent tab.
#
# Turning it on the first time creates the account's "Magpie AI" agent bot, connects it to the agent service,
# points the bot's webhook at the address the service hands back and adds the "Magpie" dashboard app (the drafts
# side panel). Each save then attaches the bot to exactly the chosen inboxes and tells the service which ones it
# works in. Magpie only writes drafts: a person sends every reply.
class Magpie::AiAgent
  BOT_NAME = 'Magpie AI'.freeze
  PANEL_TITLE = 'Magpie'.freeze

  def initialize(account:, user:, client: Magpie::AgentClient.new)
    @account = account
    @user = user
    @client = client
  end

  # Whether this is the account's own Magpie bot, for the endpoints only it may use.
  def self.bot_of?(account, bot)
    bot.is_a?(AgentBot) && bot.account_id == account.id && bot.name == BOT_NAME
  end

  # Makes the bot and tells the agent service about it, once.
  def ensure_connected
    connect unless bot.present? && @client.state(@account.id)['connected']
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
    state
  end

  # Who Magpie answers on one channel. Needs no connection or bot change, since only the agent service keeps it.
  def set_inbox_audience(inbox, audience)
    @client.update_inbox(@account.id, inbox.id, audience: audience)
  end

  # Off, Draft or Auto for one channel, from the AI Agent tab. The first channel turned on connects the account.
  def set_inbox_mode(inbox, mode, audience: nil)
    ensure_connected
    result = @client.update_inbox(@account.id, inbox.id, mode: mode, audience: audience)
    if mode == 'off'
      AgentBotInbox.where(account: @account, agent_bot: bot, inbox: inbox).destroy_all
    else
      attach_to(inbox)
    end
    result
  end

  private

  def bot
    @bot ||= @account.agent_bots.find_by(name: BOT_NAME)
  end

  def connect
    @bot = bot || @account.agent_bots.create!(
      name: BOT_NAME, description: I18n.t('magpie.ai_agent.bot_description'), bot_type: :webhook, outgoing_url: ''
    )
    addresses = @client.connect(@account.id, name: @account.name, bot: @bot)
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

  def attach_to(inbox)
    agent_bot_inbox = inbox.agent_bot_inbox || AgentBotInbox.new(inbox: inbox)
    agent_bot_inbox.update!(agent_bot: bot, status: :active)
  end
end
