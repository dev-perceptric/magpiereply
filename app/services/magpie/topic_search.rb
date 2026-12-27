# Which of some chats are about a topic.
class Magpie::TopicSearch
  def initialize(account, condition)
    @account = account
    @condition = condition
  end

  # Takes up to 20 chats. read is how many had something from the customer.
  def among(conversations)
    chats = conversations.filter_map { |conversation| Magpie::ChatText.new(conversation).for_sorting }
                         .select { |chat| chat[:history].any? { |message| message[:role] == 'customer' } }
    return { matching: [], read: 0 } if chats.empty?

    sorted = Magpie::ChatHelpersClient.new.sort(@account.id, chats: chats, questions: [{ text: @condition, newest_only: false }])
    { matching: sorted.select { |chat| chat['yes'].any? }.pluck('id'), read: chats.size }
  end
end
