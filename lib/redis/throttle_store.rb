# The store for Rack::Attack's request counters. The store adds the namespace itself: with a Redis::Namespace client,
# Rails' EXPIRE call missed the prefix, and the counters stayed forever.
module Redis::ThrottleStore
  NAMESPACE = 'velma'.freeze
  # Every request waits for its counters, so a stuck Redis is given up on fast and the request goes on uncounted.
  TIMEOUT = 0.25

  def self.build
    ActiveSupport::Cache::RedisCacheStore.new(
      **Redis::Config.app,
      # Rails sets each of these to 1 second, which would win over `timeout`.
      connect_timeout: TIMEOUT,
      read_timeout: TIMEOUT,
      write_timeout: TIMEOUT,
      reconnect_attempts: 0,
      namespace: NAMESPACE,
      pool: { size: ENV.fetch('REDIS_VELMA_SIZE', 10).to_i, timeout: TIMEOUT }
    )
  end
end
