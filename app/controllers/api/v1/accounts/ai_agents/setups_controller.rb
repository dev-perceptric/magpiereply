# The Get started checklist: the agent's four steps, plus whether a website chat has had a conversation.
class Api::V1::Accounts::AiAgents::SetupsController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: train_client.setup(Current.account.id).merge('widget' => widget_conversation?)
  end

  private

  def widget_conversation?
    Current.account.conversations.joins(:inbox).exists?(inboxes: { channel_type: 'Channel::WebWidget' })
  end
end
