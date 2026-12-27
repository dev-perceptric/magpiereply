# "Suggest with Magpie" for a chat's labels and priority. The person picks what to keep.
class Api::V1::Accounts::Conversations::SuggestionsController < Api::V1::Accounts::Conversations::BaseController
  include Magpie::StaffHelp

  def labels
    candidates = Current.account.labels.where.not(title: @conversation.label_list).to_a
    titles = candidates.any? ? suggest(labels: candidates)&.fetch('labels') : []
    render json: { labels: Array(titles).map { |title| { title: title } } }
  end

  def priority
    render json: { priority: suggest(priority: true)&.fetch('priority') }
  end

  private

  def suggest(wanted)
    chat = Magpie::ChatText.new(@conversation).for_sorting
    Magpie::ChatHelpersClient.new.sort(Current.account.id, chats: [chat], **wanted).first if chat
  end
end
