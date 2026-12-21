require 'rails_helper'

# A field the team locked can only be set by the team, the account API or a customer who passed the identity check.
RSpec.describe 'Locked contact fields', type: :request do
  let(:account) { create(:account) }
  let(:web_widget) { create(:channel_widget, account: account) }
  let(:contact) { create(:contact, account: account, custom_attributes: { 'plan' => 'free' }) }
  let(:contact_inbox) { create(:contact_inbox, contact: contact, inbox: web_widget.inbox) }
  let(:token) { Widget::TokenService.new(payload: { source_id: contact_inbox.source_id, inbox_id: web_widget.inbox.id }).generate_token }
  let(:headers) { { 'X-Auth-Token' => token } }

  before do
    create(:custom_attribute_definition, account: account, attribute_model: 'contact_attribute', attribute_key: 'plan', widget_locked: true)
    create(:custom_attribute_definition, account: account, attribute_model: 'contact_attribute', attribute_key: 'color')
  end

  describe 'the website widget' do
    it 'ignores locked keys without the identity check' do
      patch '/api/v1/widget/contact', params: { website_token: web_widget.website_token, custom_attributes: { plan: 'enterprise', color: 'red' } },
                                      headers: headers, as: :json

      expect(response).to have_http_status(:success)
      expect(contact.reload.custom_attributes).to eq('plan' => 'free', 'color' => 'red')
    end

    it 'saves locked keys with the identity check' do
      identifier = 'user-1'
      patch '/api/v1/widget/contact/set_user',
            params: { website_token: web_widget.website_token, identifier: identifier,
                      identifier_hash: OpenSSL::HMAC.hexdigest('sha256', web_widget.hmac_token, identifier),
                      custom_attributes: { plan: 'enterprise' } },
            headers: headers, as: :json

      expect(response).to have_http_status(:success)
      expect(contact.reload.custom_attributes).to include('plan' => 'enterprise')
    end

    it 'keeps a locked key a visitor tries to remove' do
      post '/api/v1/widget/contact/destroy_custom_attributes',
           params: { website_token: web_widget.website_token, custom_attributes: %w[plan] }, headers: headers, as: :json

      expect(contact.reload.custom_attributes).to eq('plan' => 'free')
    end

    it 'ignores locked keys sent with a new conversation' do
      post '/api/v1/widget/conversations',
           params: { website_token: web_widget.website_token,
                     contact: { name: 'Visitor', email: 'visitor@example.com', custom_attributes: { plan: 'enterprise', color: 'blue' } },
                     message: { content: 'Hi', referer_url: 'https://example.com', timestamp: Time.current.to_s } },
           headers: headers, as: :json

      expect(response).to have_http_status(:success)
      expect(contact.reload.custom_attributes).to eq('plan' => 'free', 'color' => 'blue')
    end
  end

  describe 'the public client API' do
    let(:api_channel) { create(:channel_api, account: account) }

    it 'ignores locked keys on a new contact without the identity check' do
      post "/public/api/v1/inboxes/#{api_channel.identifier}/contacts",
           params: { identifier: 'u-9', custom_attributes: { plan: 'enterprise', color: 'red' } }

      expect(response).to have_http_status(:success)
      expect(account.contacts.find_by(identifier: 'u-9').custom_attributes).to eq('color' => 'red')
    end

    it 'saves locked keys on a new contact with the identity check' do
      api_channel.update!(hmac_token: 'secret')
      post "/public/api/v1/inboxes/#{api_channel.identifier}/contacts",
           params: { identifier: 'u-9', identifier_hash: OpenSSL::HMAC.hexdigest('sha256', 'secret', 'u-9'),
                     custom_attributes: { plan: 'enterprise' } }

      expect(response).to have_http_status(:success)
      expect(account.contacts.find_by(identifier: 'u-9').custom_attributes).to eq('plan' => 'enterprise')
    end
  end

  it 'lets the team set a locked key through the account API' do
    admin = create(:user, :administrator, account: account)
    patch "/api/v1/accounts/#{account.id}/contacts/#{contact.id}", params: { custom_attributes: { plan: 'enterprise' } },
                                                                   headers: admin.create_new_auth_token, as: :json

    expect(response).to have_http_status(:success)
    expect(contact.reload.custom_attributes).to include('plan' => 'enterprise')
  end
end
