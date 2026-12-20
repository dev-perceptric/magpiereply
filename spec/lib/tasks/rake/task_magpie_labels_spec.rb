require 'rake'
require 'rails_helper'

RSpec.describe Rake::Task do
  subject(:task) { described_class['magpie:sync_ai_agent_labels'] }

  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:with_agent) { create(:account) }
  let(:failing) { create(:account) }
  let(:without_agent) { create(:account) }

  def guidance_url(account)
    "#{agent_url}/internal/accounts/#{account.id}/train/guidance"
  end

  before do
    task.reenable
    [with_agent, failing].each { |account| create(:agent_bot, account: account, name: Magpie::AiAgent::BOT_NAME) }
    create(:agent_bot, account: without_agent, name: 'Other bot')
    items = [{ enabled: true, labels: ['vip'] }]
    stub_request(:get, guidance_url(with_agent)).to_return(status: 200, headers: json, body: { live: { value: { items: items } } }.to_json)
    stub_request(:get, guidance_url(failing)).to_return(status: 500, headers: json, body: '{}')
  end

  it 'creates the labels of live guidance for every account with Magpie AI, and keeps going past a failure' do
    allow(Rails.logger).to receive(:error)
    with_modified_env(**env) { expect { task.invoke }.to output(/Synced labels for 1 of 2 accounts/).to_stdout }

    expect(with_agent.labels.pluck(:title)).to contain_exactly('needs-human', 'vip')
    expect(failing.labels.pluck(:title)).to eq(['needs-human'])
    expect(without_agent.labels).to be_empty
    expect(a_request(:get, guidance_url(without_agent))).not_to have_been_made
    expect(Rails.logger).to have_received(:error).with(/account #{failing.id}/)
  end

  it 'stops when the agent service is not configured' do
    with_modified_env(MAGPIE_AGENT_URL: nil, MAGPIE_AGENT_KEY: nil) do
      expect { task.invoke }.to raise_error(SystemExit).and output(/MAGPIE_AGENT_URL/).to_stderr
    end
  end
end
