# A new message means a chat may have something to sort once it goes still.
class MagpieCheckListener < BaseListener
  def message_created(event)
    message = extract_message_and_account(event)[0]
    return if !message.incoming? || message.private || message.auto_reply_email?
    return unless Magpie::ChatCheckup.wanted?(message.account)

    Magpie::CheckChatJob.wait_for(message.conversation)
  end
end
