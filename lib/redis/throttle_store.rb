# Rack::Attack's request counters.
class Redis::ThrottleStore < ActiveSupport::Cache::RedisCacheStore
  # Every request waits for its counters, so a stuck Redis is given up on fast.
  TIMEOUT = 0.25

  def self.build
    new(
      **Redis::Config.app,
      # Rails sets each of these to 1 second, which would win over `timeout`.
      connect_timeout: TIMEOUT,
      read_timeout: TIMEOUT,
      write_timeout: TIMEOUT,
      reconnect_attempts: 0,
      namespace: 'velma',
      pool: { size: ENV.fetch('REDIS_VELMA_SIZE', 10).to_i, timeout: TIMEOUT }
    )
  end

  # Rails answers nil when Redis fails, and Rack::Attack would then write 1 over the real count.
  def increment(...)
    super || 1
  end
end
