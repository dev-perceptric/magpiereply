require 'rails_helper'

# Goes through Rack::Attack's own cache and a real Redis, because both change how the counters behave.
describe Redis::ThrottleStore do
  let(:name) { "spec:#{SecureRandom.hex(8)}" }
  let!(:redis) { Redis.new(Redis::Config.app) }
  let(:cache) { Rack::Attack::Cache.new(store: described_class.build) }
  let(:period) { 1.day.to_i }

  after do
    redis.scan_each(match: "velma:rack::attack:*#{name}") { |key| redis.del(key) }
    redis.close
  end

  it 'is the store that Rack::Attack uses' do
    expect(Rack::Attack.cache.store).to be_a(described_class)
  end

  it 'counts under the velma namespace and lets the counter expire' do
    expect([cache.count(name, period), cache.count(name, period)]).to eq([1, 2])

    key = redis.scan_each(match: "velma:rack::attack:*#{name}").first
    expect(redis.ttl(key)).to be_between(1, period + 1)
  end

  it 'keeps the count when Redis stalls for a moment' do
    3.times { cache.count(name, period) }
    redis.call('CLIENT', 'PAUSE', 300)
    cache.count(name, period)
    sleep 0.3

    expect(cache.count(name, period)).to be > 3
  end

  it 'gives up fast when Redis is stuck, so the request goes on' do
    stuck = TCPServer.new('127.0.0.1', 0)
    allow(Redis::Config).to receive(:app).and_return(Redis::Config.base_config.merge(url: "redis://127.0.0.1:#{stuck.addr[1]}"))
    stuck_cache = Rack::Attack::Cache.new(store: described_class.build)
    started_at = Time.zone.now

    expect(stuck_cache.count(name, period)).to eq(1)
    expect(Time.zone.now - started_at).to be < 0.45
  ensure
    stuck.close
  end
end
