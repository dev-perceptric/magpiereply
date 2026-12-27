require 'rails_helper'
require 'vips'

RSpec.describe 'AI agent attachments', type: :request do
  let(:account) { create(:account) }
  # The website widget already turns away files with a wrong type, so this uses a channel that doesn't.
  let(:inbox) { create(:inbox, account: account, channel: create(:channel_api, account: account)) }
  let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:message) { create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :incoming) }

  before { create(:agent_bot_inbox, inbox: inbox, agent_bot: bot) }

  def attach(file_type, content, filename)
    message.attachments.create!(account: account, file_type: file_type, file: { io: StringIO.new(content), filename: filename })
  end

  def path(attachment)
    "/api/v1/accounts/#{account.id}/ai_agent/attachments/#{attachment.id}"
  end

  def read(attachment, token: bot.access_token.token)
    get path(attachment), headers: { api_access_token: token }
  end

  it 'gives a picture back as a JPEG no larger than Claude reads' do
    big = Vips::Image.black(3000, 1500, bands: 3).pngsave_buffer
    read(attach(:image, big, 'big.png'))

    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq('image/jpeg')
    shrunk = Vips::Image.new_from_buffer(response.body, '')
    expect([shrunk.width, shrunk.height]).to eq([1568, 784])
  end

  it 'refuses a file that only says it is a picture, and one that is broken' do
    read(attach(:image, '<html><script>alert(1)</script></html>', 'photo.png'))
    expect(response).to have_http_status(:unprocessable_entity)

    read(attach(:image, "\x89PNG\r\n\x1A\nnot really".b, 'broken.png'))
    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'refuses other files, and a file that lives outside the app' do
    read(attach(:file, '%PDF-1.4', 'invoice.pdf'))
    expect(response).to have_http_status(:unprocessable_entity)

    read(message.attachments.create!(account: account, file_type: :image, external_url: 'https://example.com/a.png'))
    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'keeps what was said in a voice note, and shows it to people in the chat' do
    voice = attach(:audio, Rails.root.join('spec/assets/sample.ogg').binread, 'note.ogg')
    read(voice)
    expect(response).to have_http_status(:ok)

    expect(Rails.configuration.dispatcher).to receive(:dispatch).with('message.updated', any_args).at_least(:once)
    put path(voice), params: { transcribed_text: 'Where is my order?' }, headers: { api_access_token: bot.access_token.token }, as: :json
    expect(response).to have_http_status(:no_content)
    expect(voice.reload.push_event_data[:transcribed_text]).to eq('Where is my order?')
  end

  it "is closed to other bots, other accounts' files and files a teammate sent" do
    picture = attach(:image, Vips::Image.black(10, 10).pngsave_buffer, 'a.png')
    read(picture, token: create(:agent_bot, account: account, name: 'Order bot').access_token.token)
    expect(response).to have_http_status(:unauthorized)

    message.update!(message_type: :outgoing)
    read(picture)
    expect(response).to have_http_status(:not_found)

    other = create(:message, message_type: :incoming)
    read(other.attachments.create!(account: other.account, file_type: :image, file: { io: StringIO.new('x'), filename: 'a.png' }))
    expect(response).to have_http_status(:not_found)
  end
end
