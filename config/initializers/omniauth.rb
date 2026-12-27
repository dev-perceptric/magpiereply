# OmniAuth configuration
# Sets the full host URL for callbacks and proper redirect handling
OmniAuth.config.full_host = ENV.fetch('FRONTEND_URL', 'http://localhost:3000')

Rails.application.config.middleware.use OmniAuth::Builder do
  # The keys are read on each request, so ones saved in Super Admin work without a restart.
  provider :google_oauth2, provider_ignores_state: true, setup: lambda { |env|
    env['omniauth.strategy'].options.merge!(GlobalConfigService.google_login_keys)
  }
end
