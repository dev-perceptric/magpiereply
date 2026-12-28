# == Schema Information
#
# Table name: credit_purchases
#
#  id                         :bigint           not null, primary key
#  credits                    :integer          not null
#  created_at                 :datetime         not null
#  updated_at                 :datetime         not null
#  account_id                 :bigint           not null
#  stripe_checkout_session_id :string           not null
#
# Indexes
#
#  index_credit_purchases_on_account_id                  (account_id)
#  index_credit_purchases_on_stripe_checkout_session_id  (stripe_checkout_session_id) UNIQUE
#
# One payment for extra credits. Stripe can tell us about the same payment more than once, so each is added once.
class CreditPurchase < ApplicationRecord
  belongs_to :account

  validates :credits, numericality: { greater_than: 0 }
end
