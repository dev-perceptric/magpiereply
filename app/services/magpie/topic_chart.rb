# How many chats were about a topic, by when they started.
class Magpie::TopicChart
  include TimezoneHelper

  INTERVALS = { 'hour' => 1.hour, 'six_hours' => 6.hours, 'day' => 1.day }.freeze
  LONGEST_RANGE = 31.days

  class InvalidParameters < StandardError; end

  def initialize(topic, params)
    @topic = topic
    @step = INTERVALS[params[:interval]]
    @zone = Time.find_zone(params[:timezone]) || Time.zone
    @since = Time.zone.at(params[:since].to_i)
    @until = Time.zone.at(params[:until].to_i)
    raise InvalidParameters if @step.nil? || @until <= @since || @until - @since > LONGEST_RANGE
  end

  def buckets
    starts = bucket_starts
    counts = started_at(starts.first...@until).map { |time| starts.rindex { |start| start <= time } }.tally
    starts.each_with_index.map do |start, index|
      { start: start.to_i, count: counts.fetch(index, 0), covered: @topic.covers?(start, [start + @step, @until].min) }
    end
  end

  # The chats behind one bar, newest first.
  def conversations(bucket_start)
    from = @zone.at(bucket_start.to_i)
    till = [from + @step, @until].min
    @topic.account.conversations.where(id: @topic.matches.select(:conversation_id), created_at: from...till)
          .includes(:assignee, :contact, :inbox).order(created_at: :desc)
  end

  private

  def started_at(range)
    @topic.account.conversations.where(id: @topic.matches.select(:conversation_id), created_at: range).pluck(:created_at)
  end

  def bucket_starts
    first = @since.in_time_zone(@zone)
    first = @step == 1.hour ? first.beginning_of_hour : first.beginning_of_day
    starts = [first]
    starts << (starts.last + @step) while starts.last + @step < @until
    starts
  end
end
