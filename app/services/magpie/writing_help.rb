# The reply box buttons: rewrite a draft, summarize the chat, suggest a reply, and change the last result.
class Magpie::WritingHelp
  # The chat is read by these. A rewrite only needs the draft.
  CHAT_OPERATIONS = %w[summarize reply_suggestion].freeze
  OPERATIONS = (CHAT_OPERATIONS + %w[fix_spelling_grammar improve casual professional friendly confident straightforward]).freeze

  def initialize(account:, user:, conversation: nil)
    @account = account
    @user = user
    @conversation = conversation
  end

  # change is what was written last and what the person wants different.
  def write(operation, text: '', change: nil)
    Magpie::AiAgent.new(account: @account, user: @user).ensure_connected
    written = Magpie::StaffClient.new.write(
      @account.id,
      operation: operation, text: text.to_s, change: change, language: @account.locale_english_name.capitalize,
      history: CHAT_OPERATIONS.include?(operation) && @conversation ? Magpie::ChatText.new(@conversation).history : [],
      channel: @conversation&.inbox&.email? ? 'email' : 'chat'
    )
    # What a follow-up needs: the browser sends it back with the change the person asks for.
    { message: written, follow_up_context: { event_name: operation, last_response: written } }
  end
end
