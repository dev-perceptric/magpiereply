require 'rails_helper'
require 'ruby-vips'

# Avatars and message previews are resized on the server, so the image packages have to work together for real here.
RSpec.describe 'Image variants' do # rubocop:disable RSpec/DescribeClass
  def resized(filename, content_type)
    blob = ActiveStorage::Blob.create_and_upload!(io: Rails.root.join('spec/assets', filename).open, filename: filename, content_type: content_type)
    Vips::Image.new_from_buffer(blob.representation(resize_to_fill: [250, nil]).processed.image.download, '')
  end

  it 'resizes an avatar to the width the app asks for' do
    expect(resized('avatar.png', 'image/png').width).to eq(250)
  end
end
