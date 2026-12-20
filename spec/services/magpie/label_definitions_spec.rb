require 'rails_helper'

RSpec.describe Magpie::LabelDefinitions do
  let(:account) { create(:account) }
  let(:items) { [{ 'enabled' => true, 'labels' => ['refund'] }, { 'enabled' => false, 'labels' => ['skip'] }] }

  it 'creates needs-human and the labels of enabled items only' do
    described_class.new(account).sync(items)
    expect(account.labels.pluck(:title)).to contain_exactly('needs-human', 'refund')
    expect(account.labels.find_by!(title: 'refund')).to have_attributes(
      show_on_sidebar: true, description: 'Magpie adds this label when one of its policies applies.'
    )
  end

  it 'keeps the color and description of a label that exists' do
    account.labels.create!(title: 'refund', color: '#ff0000', description: 'Ours')
    described_class.new(account).sync(items)
    expect(account.labels.find_by!(title: 'refund')).to have_attributes(color: '#ff0000', description: 'Ours')
  end

  it 'creates only needs-human without items, and is safe to repeat' do
    2.times { described_class.new(account).sync(nil) }
    expect(account.labels.pluck(:title)).to eq(['needs-human'])
  end

  it 'skips a title Label cannot accept and still creates the others' do
    described_class.new(account).sync([{ 'enabled' => true, 'labels' => %w[a refund] }])
    expect(account.labels.pluck(:title)).to contain_exactly('needs-human', 'refund')
  end
end
