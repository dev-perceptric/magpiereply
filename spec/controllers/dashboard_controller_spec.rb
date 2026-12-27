require 'rails_helper'

describe '/app/login', type: :request do
  context 'without DEFAULT_LOCALE' do
    it 'renders the dashboard' do
      get '/app/login'
      expect(response).to have_http_status(:success)
    end
  end

  context 'with DEFAULT_LOCALE' do
    it 'renders the dashboard' do
      with_modified_env DEFAULT_LOCALE: 'pt_BR' do
        get '/app/login'
        expect(response).to have_http_status(:success)
        expect(response.body).to include "selectedLocale: 'pt_BR'"
      end
    end
  end

  context 'with Google keys' do
    before { GlobalConfig.clear_cache }
    after { GlobalConfig.clear_cache }

    def save_config(name, value)
      InstallationConfig.find_or_initialize_by(name: name).update!(value: value, locked: false)
    end

    it 'shows the Google button with keys saved in Super Admin, and keeps Gmail inboxes off' do
      save_config('GOOGLE_OAUTH_CLIENT_ID', 'saved-id')
      save_config('GOOGLE_OAUTH_CLIENT_SECRET', 'saved-secret')

      with_modified_env FRONTEND_URL: 'https://app.example.com', GOOGLE_OAUTH_CALLBACK_URL: nil do
        get '/app/login'
      end

      expect(response.body).to include("googleOAuthClientId: 'saved-id'")
      expect(response.body).to include("googleOAuthCallbackUrl: 'https://app.example.com/omniauth/google_oauth2/callback'")
      expect(response.body).to include('gmailInboxSignInEnabled: false')
      expect(response.body).not_to include('saved-secret')
    end

    it 'offers Gmail inboxes once that is turned on' do
      save_config('GOOGLE_OAUTH_CLIENT_ID', 'saved-id')
      save_config('ENABLE_GMAIL_INBOX_SIGN_IN', true)

      get '/app/login'

      expect(response.body).to include('gmailInboxSignInEnabled: true')
    end

    it 'still reads keys from the environment when the Super Admin rows are blank' do
      save_config('GOOGLE_OAUTH_CLIENT_ID', nil)
      save_config('GOOGLE_OAUTH_CLIENT_SECRET', nil)

      with_modified_env GOOGLE_OAUTH_CLIENT_ID: 'env-id', GOOGLE_OAUTH_CLIENT_SECRET: 'env-secret' do
        get '/app/login'
        expect(response.body).to include("googleOAuthClientId: 'env-id'")
      end
    end
  end

  context 'with non-HTML format' do
    it 'returns not acceptable for JSON with error message' do
      get '/app/login', headers: { 'Accept' => 'application/json' }
      expect(response).to have_http_status(:not_acceptable)
      expect(response.parsed_body).to eq({ 'error' => 'Please use API routes instead of dashboard routes for JSON requests' })
    end
  end

  # Routes are loaded once on app start
  # hence Rails.application.reload_routes! is used in this spec
  # ref : https://stackoverflow.com/a/63584877/939299
  context 'with CW_API_ONLY_SERVER true' do
    it 'returns 404' do
      with_modified_env CW_API_ONLY_SERVER: 'true' do
        Rails.application.reload_routes!
        get '/app/login'
        expect(response).to have_http_status(:not_found)
      end
      Rails.application.reload_routes!
    end
  end
end
