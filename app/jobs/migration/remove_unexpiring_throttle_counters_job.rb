# Deletes the request counters that Rack::Attack left in Redis without an end before Redis::ThrottleStore.
class Migration::RemoveUnexpiringThrottleCountersJob < ApplicationJob
  queue_as :async_database_migration

  BATCH_SIZE = 1000

  def perform
    redis = Redis.new(Redis::Config.app)
    redis.scan_each(match: "#{Redis::ThrottleStore::NAMESPACE}:rack::attack:*", count: BATCH_SIZE).each_slice(BATCH_SIZE) do |keys|
      lifetimes = redis.pipelined { |pipeline| keys.each { |key| pipeline.ttl(key) } }
      unexpiring = keys.zip(lifetimes).filter_map { |key, lifetime| key if lifetime == -1 }
      redis.unlink(*unexpiring) if unexpiring.any?
    end
  rescue Redis::BaseError => e
    # Leftover counters only take up memory, so they shouldn't stop a deploy.
    Rails.logger.warn("Couldn't remove old request counters from Redis: #{e.message}")
  ensure
    redis&.close
  end
end
