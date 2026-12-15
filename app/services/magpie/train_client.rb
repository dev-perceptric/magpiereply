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

  def publish_train(account_id)
    request(:post, "/internal/accounts/#{account_id}/train/publish")
  end
end
