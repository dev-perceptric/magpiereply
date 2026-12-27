# The agent service's Train sections: a draft copy admins edit and the live copy customers meet once published.
class Magpie::TrainClient < Magpie::AgentClient
  # The agent refuses a publisher name longer than this.
  MAX_BY_LENGTH = 100

  def train(account_id)
    request(:get, "/internal/accounts/#{account_id}/train")
  end

  def train_section(account_id, section)
    request(:get, "/internal/accounts/#{account_id}/train/#{section}")
  end

  def update_train_section(account_id, section, value, updated_at)
    request(:put, "/internal/accounts/#{account_id}/train/#{section}", { value: value, updated_at: updated_at })
  end

  # What Magpie reads about one contact. The agent's 404 ("We couldn't find that contact.") reaches the person as written.
  def preview_customer(account_id, contact_id:, use_draft:)
    request(:post, "/internal/accounts/#{account_id}/train/customer_data/preview",
            { contact_id: contact_id, use_draft: use_draft }, keep_not_found: true)
  end

  def publish_train(account_id, note: nil, by: nil)
    request(:post, "/internal/accounts/#{account_id}/train/publish", { note: note, by: by&.truncate(MAX_BY_LENGTH, omission: '') }.compact)
  end

  def releases(account_id)
    request(:get, "/internal/accounts/#{account_id}/train/releases", keep_not_found: true)
  end

  # The agent's 404 is rewritten so the person never reads "That website or file was already removed."
  def rollback_release(account_id, number, by:)
    request(:post, "/internal/accounts/#{account_id}/train/releases/#{number.to_i}/rollback",
            { by: by&.truncate(MAX_BY_LENGTH, omission: '') }.compact, keep_not_found: true)
  rescue Rejected => e
    raise unless e.status == :not_found

    raise Rejected.new(I18n.t('magpie.ai_agent.release_missing'), :not_found)
  end

  # How many times Magpie used each item of one kind (guidance, rule, procedure or source) in the last 28 days.
  def item_stats(account_id, kind)
    request(:get, "/internal/accounts/#{account_id}/stats/#{ERB::Util.url_encode(kind)}")
  end

  # The agent answers 404 when the account has no team yet; the page reads that as "nothing set up".
  def setup(account_id)
    request(:get, "/internal/accounts/#{account_id}/setup", keep_not_found: true)
  end

  def deploy_summary(account_id)
    request(:get, "/internal/accounts/#{account_id}/deploy", keep_not_found: true)
  end

  def add_snippet(account_id, title:, body:, gap_id: nil)
    request(:post, "/internal/accounts/#{account_id}/snippets", { title: title, body: body, gap_id: gap_id }.compact)
  end

  def update_snippet(account_id, source_id, title:, body:)
    request(:put, "/internal/accounts/#{account_id}/snippets/#{source_id.to_i}", { title: title, body: body })
  end

  def set_source_use(account_id, source_id, use)
    request(:patch, "/internal/accounts/#{account_id}/sources/#{source_id.to_i}", { use_for_magpie: use })
  end

  def set_portal_use(account_id, slug, use)
    request(:put, "/internal/accounts/#{account_id}/portals/#{ERB::Util.url_encode(slug)}", { use_for_magpie: use })
  end

  # Every open one, or only a conversation's, for the AI training card in the inbox.
  # What Magpie missed in one conversation, and what a teammate does about it.
  def gaps(account_id, conversation_id)
    request(:get, conversation_gaps(account_id, conversation_id))
  end

  def report_wrong_answer(account_id, conversation_id, question:, reply:)
    request(:post, conversation_gaps(account_id, conversation_id), { question: question, reply: reply })
  end

  def suggest_answer(account_id, conversation_id, gap_id, suggestion)
    request(:post, "#{conversation_gaps(account_id, conversation_id)}/#{gap_id.to_i}/suggest", suggestion)
  end

  def dismiss_gap(account_id, conversation_id, gap_id)
    request(:post, "#{conversation_gaps(account_id, conversation_id)}/#{gap_id.to_i}/dismiss")
  end

  def answers(account_id)
    request(:get, "/internal/accounts/#{account_id}/answers")
  end

  def search_answers(account_id, conversations:)
    request(:post, "/internal/accounts/#{account_id}/answers/runs", { conversations: conversations })
  end

  def answer_question(account_id, id, answer, test: false)
    request(:post, "/internal/accounts/#{account_id}/answers/#{id.to_i}/answer", { answer: answer, test: test }, keep_not_found: true)
  end

  def skip_question(account_id, id)
    request(:post, "/internal/accounts/#{account_id}/answers/#{id.to_i}/skip", keep_not_found: true)
  end

  def questions(account_id)
    request(:get, "/internal/accounts/#{account_id}/questions")
  end

  def add_question(account_id, question:, expected:)
    request(:post, "/internal/accounts/#{account_id}/questions", { question: question, expected: expected })
  end

  # The agent answers 204. Its 404 is rewritten so the person never reads "That website or file was already removed."
  def remove_question(account_id, question_id)
    request(:delete, "/internal/accounts/#{account_id}/questions/#{question_id.to_i}", keep_not_found: true)
  rescue Rejected => e
    raise unless e.status == :not_found

    raise Rejected.new(I18n.t('magpie.ai_agent.question_missing'), :not_found)
  end

  def run_questions(account_id)
    request(:post, "/internal/accounts/#{account_id}/questions/run")
  end

  private

  def conversation_gaps(account_id, conversation_id)
    "/internal/accounts/#{account_id}/conversations/#{conversation_id}/gaps"
  end
end
