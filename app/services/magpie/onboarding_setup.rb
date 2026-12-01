# Sign-up, step 2: once the website chat widget exists, turn Magpie AI on for it in Draft mode and give it the
# team's website to read. The team sees drafts on its first conversation without visiting Settings → AI agent.
class Magpie::OnboardingSetup
  def initialize(account:, user:, inbox:, client: Magpie::AgentClient.new)
    @account = account
    @user = user
    @inbox = inbox
    @client = client
  end

  def perform
    Magpie::AiAgent.new(account: @account, user: @user, client: @client).update(enabled: true, inbox_ids: [@inbox.id], mode: 'draft')
    add_website
  end

  private

  # A website the agent turns down (not public, unreachable) only means Magpie starts without it; the team can add
  # it again from Settings → AI agent → Knowledge.
  def add_website
    return if website_url.blank? || website_already_added?

    @client.add_website(@account.id, website_url)
  rescue Magpie::AgentClient::Rejected => e
    Rails.logger.info "[Magpie::OnboardingSetup] account #{@account.id}: website not added (#{e.message})"
  end

  def website_already_added?
    @client.sources(@account.id).any? { |source| source['kind'] == 'website' }
  end

  def website_url
    @website_url ||= begin
      website = @account.custom_attributes['website'].to_s.strip
      website.blank? || website.match?(%r{\Ahttps?://}i) ? website : "https://#{website}"
    end
  end
end
