# docker/emails.sh runs these on the server to turn emails on through Claritia.
namespace :magpiereply do
  namespace :emails do
    desc 'Print "on" when the app has its Claritia key and webhook secret'
    task status: :environment do
      ready = %w[CLARITIA_API_KEY CLARITIA_WEBHOOK_SECRET].all? { |name| GlobalConfigService.load(name, nil).present? }
      puts(ready ? 'on' : 'off')
    end

    desc 'Save the Claritia key and webhook secret, read from stdin as "key<tab>value" and "secret<tab>value" lines'
    task save: :environment do
      given = $stdin.read.lines.to_h { |line| line.chomp.split("\t", 2) }
      values = { 'CLARITIA_API_KEY' => given.fetch('key'), 'CLARITIA_WEBHOOK_SECRET' => given.fetch('secret') }
      InstallationConfig.transaction do
        values.each { |name, value| InstallationConfig.find_or_initialize_by(name: name).update!(value: value, locked: false) }
      end
    end

    desc 'Send one email the way the app does: rails "magpiereply:emails:test[you@example.com]"'
    task :test, [:email] => :environment do |_task, args|
      EmailDeliveryTestMailer.delivery_test(args.fetch(:email), nil).deliver_now
    end
  end
end
