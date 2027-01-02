require 'rails_helper'

# Uses a real Redis, because it cleans up keys outside the app's own mocked namespaces.
RSpec.describe Migration::RemoveUnexpiringThrottleCountersJob do
  let(:redis) { Redis.new(Redis::Config.app) }
  let(:id) { SecureRandom.hex(8) }
  let(:leftover) { "velma:rack::attack:1:spec:#{id}" }
  let(:expiring) { "velma:rack::attack:2:spec:#{id}" }
  let(:unrelated) { "alfred:spec:#{id}" }

  after do
    redis.del(leftover, expiring, unrelated)
    redis.close
  end

  it 'removes only request counters that never expire' do
    redis.set(leftover, 1)
    redis.set(expiring, 1, ex: 60)
    redis.set(unrelated, 1)

    described_class.perform_now

    expect([leftover, expiring, unrelated].map { |key| redis.exists?(key) }).to eq([false, true, true])
  end

  it 'does not stop a deploy when Redis is down' do
    redis.ping
    allow(Redis::Config).to receive(:app).and_return(url: 'redis://127.0.0.1:1', reconnect_attempts: 0)

    expect { described_class.perform_now }.not_to raise_error
  end
end
