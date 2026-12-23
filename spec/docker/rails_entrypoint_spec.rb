require 'spec_helper'
require 'open3'
require 'tmpdir'

# Runs docker/entrypoints/rails.sh with stand-ins for bundle, pg_isready and sleep, which write down each call in order.
RSpec.describe 'docker/entrypoints/rails.sh' do # rubocop:disable RSpec/DescribeClass
  let(:bin) { Dir.mktmpdir }
  let(:calls) { File.join(bin, 'calls.log') }
  let(:prepare) { 'bundle exec rails db:chatwoot_prepare' }
  let(:check) { 'bundle exec rails db:abort_if_pending_migrations' }

  before do
    stand_in('pg_isready')
    stand_in('sleep')
    stand_in('bundle')
  end

  after { FileUtils.remove_entry(bin) }

  def stand_in(name, body = '')
    path = File.join(bin, name)
    File.write(path, "#!/bin/sh\necho \"#{name} $*\" >> #{calls}\n#{body}\n")
    File.chmod(0o755, path)
  end

  def start(*command)
    env = { 'PATH' => "#{bin}:#{ENV.fetch('PATH')}", 'DATABASE_URL' => 'postgres://postgres@db:5432/magpiereply' }
    _output, status = Open3.capture2e(env, 'docker/entrypoints/rails.sh', *command, chdir: File.expand_path('../..', __dir__))
    status
  end

  def rails_calls
    File.readlines(calls, chomp: true).grep(/bundle exec/)
  end

  it 'updates the database before the web server starts' do
    expect(start('bundle', 'exec', 'rails', 's')).to be_success
    expect(rails_calls).to eq([prepare, 'bundle exec rails s'])
  end

  it 'does not start the web server when the update fails' do
    stand_in('bundle', 'case "$*" in *db:chatwoot_prepare) exit 1 ;; esac')

    expect(start('bundle', 'exec', 'rails', 's')).not_to be_success
    expect(rails_calls).to eq([prepare])
  end

  it 'keeps Sidekiq waiting until the web container has updated the database' do
    stand_in('bundle', "case \"$*\" in *pending_migrations) [ \"$(grep -c pending_migrations #{calls})\" -ge 3 ] ;; esac")

    expect(start('bundle', 'exec', 'sidekiq', '-C', 'config/sidekiq.yml')).to be_success
    expect(rails_calls).to eq([check, check, check, 'bundle exec sidekiq -C config/sidekiq.yml'])
  end
end
