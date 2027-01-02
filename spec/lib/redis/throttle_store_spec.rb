require 'rails_helper'

# Uses a real Redis: the mock one doesn't know EXPIRE ... NX, which is where the counters went wrong.
describe Redis::ThrottleStore do
  let(:key) { "rack::attack:spec:#{SecureRandom.hex(8)}" }
  let(:redis) { Redis.new(Redis::Config.app) }

  after { redis.close }

  it 'counts under the velma namespace and lets the counter expire' do
    store = described_class.build

    expect([store.increment(key, 1, expires_in: 60), store.increment(key, 1, expires_in: 60)]).to eq([1, 2])
    expect(redis.ttl("velma:#{key}")).to be_between(1, 60)
  ensure
    redis.del("velma:#{key}")
  end

  it 'gives up fast when Redis is stuck, so the request goes on' do
    stuck = TCPServer.new('127.0.0.1', 0)
    allow(Redis::Config).to receive(:app).and_return(Redis::Config.base_config.merge(url: "redis://127.0.0.1:#{stuck.addr[1]}"))
    started_at = Time.zone.now

    expect(described_class.build.increment(key, 1, expires_in: 60)).to be_nil
    expect(Time.zone.now - started_at).to be < 1
  ensure
    stuck.close
  end
end
