# AI Agent → Train → Content: the Notion pages or Confluence spaces a signed-in import can read, for the picker. Administrators only.
class Api::V1::Accounts::AiAgents::ImportsController < Api::V1::Accounts::AiAgents::BaseController
  def choices
    render json: { choices: client.import_choices(Current.account.id, params[:kind]) }
  end
end
