# Makes one approved change to one chat, as the person who approved it.
class Magpie::StaffChangeApplier
  def initialize(chat, action, with, user)
    @chat = chat
    @action = action
    @with = with
    @user = user
  end

  def perform
    case @action
    when 'add_labels' then @chat.add_labels(@with['labels'])
    when 'assign_agent', 'unassign_agent' then assign
    when 'assign_team' then @chat.update!(team: @chat.account.teams.find(@with['team_id']))
    when 'set_status' then @chat.update!(status: @with['status'], snoozed_until: nil)
    when 'set_priority' then @chat.update!(priority: @with['priority'])
    when 'add_private_note', 'send_reply' then write
    end
  end

  private

  def assign
    Conversations::AssignmentService.new(conversation: @chat, assignee_id: @with['agent_id']).perform
  end

  def write
    note = @action == 'add_private_note'
    raise Magpie::StaffTools::Refused, 'The time to reply has passed.' unless note || @chat.can_reply?

    Messages::MessageBuilder.new(@user, @chat, { content: @with['text'], private: note }).perform
  end
end
