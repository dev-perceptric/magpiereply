require 'rails_helper'

RSpec.describe Channel::WebWidget do
  it 'gives customers a snippet with the MagpieReply name' do
    script = create(:channel_widget).web_widget_script

    expect(script).to include('window.magpieReplySDK.run(')
    expect(script).not_to match(/chatwoot/i)
  end
end
