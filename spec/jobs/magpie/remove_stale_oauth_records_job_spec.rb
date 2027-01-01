require 'rails_helper'

RSpec.describe Magpie::RemoveStaleOauthRecordsJob do
  let(:user) { create(:user) }
  let(:client) do
    Doorkeeper::Application.create!(
      name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: 'http://localhost/callback',
      scopes: 'magpie:read', confidential: false
    )
  end

  def create_token(**attributes)
    Doorkeeper::AccessToken.create!(application: client, resource_owner_id: user.id, scopes: 'magpie:read', expires_in: 3600, **attributes)
  end

  def create_code(**attributes)
    Doorkeeper::AccessGrant.create!(
      application: client, resource_owner_id: user.id, scopes: 'magpie:read', expires_in: 600, redirect_uri: 'http://localhost/callback',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256', **attributes
    )
  end

  it 'deletes tokens that can no longer be used' do
    create_token(created_at: 40.days.ago, revoked_at: 31.days.ago, use_refresh_token: true)
    create_token(created_at: 2.hours.ago)
    kept = [
      create_token(created_at: 60.days.ago, use_refresh_token: true),
      create_token(created_at: 40.days.ago, revoked_at: 29.days.ago),
      create_token(created_at: 50.minutes.ago),
      create_token(created_at: 2.hours.ago, expires_in: 1.day.to_i),
      create_token(created_at: 60.days.ago, expires_in: nil)
    ]

    described_class.perform_now

    expect(Doorkeeper::AccessToken.all).to match_array(kept)
  end

  it 'deletes codes that can no longer be used' do
    create_code(created_at: 31.days.ago, revoked_at: 31.days.ago)
    create_code(created_at: 11.minutes.ago)
    kept = [create_code, create_code(created_at: 1.day.ago, revoked_at: 1.day.ago)]

    described_class.perform_now

    expect(Doorkeeper::AccessGrant.all).to match_array(kept)
  end

  it 'keeps the apps and people themselves' do
    create_token(created_at: 40.days.ago, revoked_at: 31.days.ago)

    described_class.perform_now

    expect(Doorkeeper::Application.all).to eq([client])
    expect(User.exists?(user.id)).to be(true)
  end

  it 'runs daily' do
    schedule = Sidekiq::Cron::Support.load_yaml(ERB.new(Rails.root.join('config/schedule.yml').read).result)

    expect(schedule['magpie_remove_stale_oauth_records_job']).to eq(
      'cron' => '30 2 * * *', 'class' => described_class.name, 'queue' => 'purgable'
    )
  end
end
