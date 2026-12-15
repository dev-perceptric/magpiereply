# The agent service's Train sections: a draft copy admins edit and the live copy customers meet once published.
class Magpie::TrainClient < Magpie::AgentClient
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

  def publish_train(account_id)
    request(:post, "/internal/accounts/#{account_id}/train/publish")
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

  def gaps(account_id)
    request(:get, "/internal/accounts/#{account_id}/gaps")
  end

  def dismiss_gap(account_id, gap_id)
    request(:post, "/internal/accounts/#{account_id}/gaps/#{gap_id.to_i}/dismiss")
  end
end
