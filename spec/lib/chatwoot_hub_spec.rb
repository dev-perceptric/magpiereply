require 'rails_helper'

describe ChatwootHub do
  describe '.base_url' do
    it 'uses the static hub url' do
      expect(described_class::DEFAULT_BASE_URL).to eq('https://hub.2.chatwoot.com')
      expect(described_class.base_url).to eq('https://hub.2.chatwoot.com')
    end
  end

  it 'generates installation identifier' do
    installation_identifier = described_class.installation_identifier
    expect(installation_identifier).not_to be_nil
    expect(described_class.installation_identifier).to eq installation_identifier
  end

  # Upstream's servers got a daily report from every install: its address, version and customer counts, and the
  # owner's name and email at sign-up. MagpieReply sends none of that.
  it 'has no way to report this installation upstream' do
    expect(described_class).not_to respond_to(:sync_with_hub)
    expect(described_class).not_to respond_to(:register_instance)
    expect(described_class).not_to respond_to(:emit_event)
    expect(described_class).not_to respond_to(:instance_metrics)
  end

  it 'has no scheduled job that calls it' do
    expect(Rails.root.join('config/schedule.yml').read).not_to include('CheckNewVersions', 'TriggerDailyScheduledItems')
  end
end
