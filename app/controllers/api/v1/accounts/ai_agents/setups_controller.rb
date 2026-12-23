# The Get started checklist: the agent's four steps, plus whether a website chat has had a conversation and which
# website inboxes have been seen on a site.
class Api::V1::Accounts::AiAgents::SetupsController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: train_client.setup(Current.account.id).merge('widget' => widget_conversation?, 'widget_seen' => seen_inbox_ids)
  end

  private

  def widget_conversation?
    Current.account.conversations.joins(:inbox).exists?(inboxes: { channel_type: 'Channel::WebWidget' })
  end

  # Loading the chat on a page makes a contact inbox for a new visitor, so one of those means the code is installed.
  def seen_inbox_ids
    Current.account.inboxes.where(channel_type: 'Channel::WebWidget')
           .where(ContactInbox.where('contact_inboxes.inbox_id = inboxes.id').arel.exists).ids
  end
end
