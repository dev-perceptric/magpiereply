FactoryBot.define do
  factory :magpie_topic, class: 'Magpie::Topic' do
    account
    name { 'Refunds' }
    condition { 'A customer asks for their money back' }
    icon { 'chat-3-line' }
    icon_color { '#3B82F6' }
    covered_from { 7.days.ago }
    looked_back_at { Time.current }
  end
end
