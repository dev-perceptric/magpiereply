# The agent service's AI drafting: change sets a person keeps or drops, the requests that make them, and MCP keys.
# Ask, Draft and a setup only start a job, so every call answers within the default timeout. A 404 carries the agent's
# own sentence, so the person reads which thing is gone.
class Magpie::DraftingClient < Magpie::AgentClient
  # The agent refuses a longer name.
  MAX_BY_LENGTH = 100

  def usage(account_id)
    request(:get, "#{base(account_id)}/usage")
  end

  def change_sets(account_id)
    request(:get, "#{base(account_id)}/sets")
  end

  def change_set(account_id, id)
    request(:get, "#{base(account_id)}/sets/#{id.to_i}", keep_not_found: true)
  end

  # Changes a person pasted from their own AI app, ready to review.
  def paste_set(account_id, note:, changes:, by:)
    request(:post, "#{base(account_id)}/sets/paste", { note: note, changes: changes, by: cut(by) })
  end

  def keep_set(account_id, id, by:)
    request(:post, "#{base(account_id)}/sets/#{id.to_i}/keep", { by: cut(by) }, keep_not_found: true)
  end

  def drop_set(account_id, id, by:)
    request(:post, "#{base(account_id)}/sets/#{id.to_i}/drop", { by: cut(by) }, keep_not_found: true)
  end

  def undo_set(account_id, id, by:)
    request(:post, "#{base(account_id)}/sets/#{id.to_i}/undo", { by: cut(by) }, keep_not_found: true)
  end

  # value is the person's edited version; without it the change is kept as drafted.
  def keep_change(account_id, id, section:, by:, value: nil)
    request(:post, "#{base(account_id)}/changes/#{id.to_i}/keep", { section: section, value: value, by: cut(by) }.compact, keep_not_found: true)
  end

  def drop_change(account_id, id, by:)
    request(:post, "#{base(account_id)}/changes/#{id.to_i}/drop", { by: cut(by) }, keep_not_found: true)
  end

  # turn_id is the turn "Fix this" was pressed on.
  def ask(account_id, request:, page:, turn_id:, by:)
    request(:post, "#{base(account_id)}/ask", { request: request, page: page, turn_id: turn_id, by: cut(by) }, keep_not_found: true)
  end

  def draft(account_id, section:, instructions:, conversations:, by:)
    request(:post, "#{base(account_id)}/draft",
            { section: section, instructions: instructions, conversations: conversations, by: cut(by) })
  end

  # How far the one-button setup is, and what the agent looks like so far.
  def auto_setup(account_id)
    request(:get, "/internal/accounts/#{account_id}/auto_setup")
  end

  def start_setup(account_id, conversations:, by:)
    request(:post, "/internal/accounts/#{account_id}/auto_setup", { conversations: conversations, by: cut(by) })
  end

  def mcp_keys(account_id)
    request(:get, "#{base(account_id)}/mcp_keys")
  end

  def create_mcp_key(account_id, name:, by:, days:, access:)
    request(:post, "#{base(account_id)}/mcp_keys", { name: name, by: cut(by), days: days, access: access })
  end

  def revoke_mcp_key(account_id, id, by:)
    request(:delete, "#{base(account_id)}/mcp_keys/#{id.to_i}", { by: cut(by) }, keep_not_found: true)
  end

  private

  def base(account_id)
    "/internal/accounts/#{account_id}/ai"
  end

  def cut(name)
    Magpie::TextUnits.cut(name, MAX_BY_LENGTH)
  end
end
