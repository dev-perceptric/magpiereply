require 'rails_helper'

RSpec.describe 'API Base', type: :request do
  describe 'request to api base url' do
    it 'returns api version' do
      get '/api/'
      expect(response).to have_http_status(:success)
      expect(response.body).to include(Chatwoot.config[:version])
      expect(response.body).to include('queue_services')
      expect(response.body).to include('data_services')
    end

    it 'checks Redis without opening a new connection each time' do
      expect(Redis).not_to receive(:new)

      get '/api/'
      expect(response.parsed_body['queue_services']).to eq('ok')
    end

    it 'says Redis is failing when it does not answer in time' do
      allow(Redis::Alfred).to receive(:with).and_raise(Redis::TimeoutError)

      get '/api/'
      expect(response).to have_http_status(:success)
      expect(response.parsed_body['queue_services']).to eq('failing')
    end

    it 'returns null mobile app minimum versions when not configured' do
      get '/api/'
      expect(response.parsed_body['mobile_app']).to eq('min_version' => { 'ios' => nil, 'android' => nil })
    end

    it 'returns the configured mobile app minimum versions' do
      create(:installation_config, name: 'MOBILE_APP_MIN_IOS_VERSION', value: '4.10.0')
      create(:installation_config, name: 'MOBILE_APP_MIN_ANDROID_VERSION', value: '4.9.8')
      GlobalConfig.clear_cache

      get '/api/'
      expect(response.parsed_body['mobile_app']).to eq('min_version' => { 'ios' => '4.10.0', 'android' => '4.9.8' })
    end
  end
end
