import { flushPromises, mount } from '@vue/test-utils';
import { useAlert } from 'dashboard/composables';
import billingAPI from 'dashboard/api/billing';
import Billing from '../Index.vue';

const replace = vi.fn();
const dispatch = vi.fn(() => Promise.resolve());
let query = {};

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query }),
  useRouter: () => ({ replace }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ dispatch }),
}));
vi.mock('dashboard/api/billing', () => ({
  default: {
    show: vi.fn(),
    checkout: vi.fn(),
    portal: vi.fn(),
    update: vi.fn(),
  },
}));

const plans = [
  {
    name: 'starter',
    seats: 3,
    ai_conversations: 300,
    price: { month: 49, year: 528 },
  },
  {
    name: 'growth',
    seats: 10,
    ai_conversations: 1000,
    price: { month: 149, year: 1608 },
  },
];

const billing = overrides => ({
  state: 'trialing',
  trial_ends_at: Math.floor(Date.now() / 1000) + 5 * 24 * 60 * 60,
  plan: 'starter',
  interval: 'month',
  subscription_status: null,
  current_period_end: null,
  cancel_at_period_end: false,
  has_customer: false,
  seats: { limit: 3, extra: 0, used: 1 },
  ai_conversations: { included: 300, used: 12 },
  plans,
  extra_seat_price: { month: 15, year: 162 },
  ai_conversation_overage_price: 0.1,
  ...overrides,
});

const assign = vi.fn();

const mountPage = async state => {
  billingAPI.show.mockResolvedValue({ data: state });
  const wrapper = mount(Billing, {
    global: {
      stubs: {
        BaseSettingsHeader: { template: '<div />' },
        WootLoadingState: { template: '<div />' },
        Dialog: {
          template: '<div class="switch-dialog" />',
          methods: { open: vi.fn(), close: vi.fn() },
        },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const buttonWithText = (wrapper, text) =>
  wrapper.findAll('button').find(button => button.text().includes(text));

describe('Settings → Billing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = {};
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true,
    });
  });

  it('shows the trial with both plans to choose from', async () => {
    const wrapper = await mountPage(billing());

    expect(wrapper.text()).toContain('BILLING_SETTINGS.STATUS.TRIALING');
    expect(wrapper.text()).toContain('$49');
    expect(wrapper.text()).toContain('$149');
    expect(buttonWithText(wrapper, 'BILLING_SETTINGS.MANAGE')).toBeUndefined();
  });

  it('shows yearly prices per month', async () => {
    const wrapper = await mountPage(billing());

    await buttonWithText(wrapper, 'BILLING_SETTINGS.INTERVAL.YEARLY').trigger(
      'click'
    );

    expect(wrapper.text()).toContain('$44');
    expect(wrapper.text()).toContain('$134');
  });

  it('sends the administrator to Stripe Checkout for the chosen plan', async () => {
    billingAPI.checkout.mockResolvedValue({
      data: { url: 'https://checkout.stripe.com/c/pay/cs_1' },
    });
    const wrapper = await mountPage(billing());

    await wrapper.findAll('button').at(-1).trigger('click');
    await flushPromises();

    expect(billingAPI.checkout).toHaveBeenCalledWith({
      plan: 'growth',
      interval: 'month',
    });
    expect(assign).toHaveBeenCalledWith(
      'https://checkout.stripe.com/c/pay/cs_1'
    );
  });

  it('waits for the plan after Checkout, then refreshes the account', async () => {
    query = { checkout: 'success' };
    const wrapper = await mountPage(
      billing({ state: 'subscribed', subscription_status: 'active' })
    );

    expect(billingAPI.show).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith('accounts/get', { silent: true });
    expect(dispatch).toHaveBeenCalledWith('setUser');
    expect(replace).toHaveBeenCalledWith({ query: {} });
    expect(wrapper.text()).toContain('BILLING_SETTINGS.STATUS.RENEWS');
  });

  it('changes extra seats on a subscription', async () => {
    const subscribed = billing({
      state: 'subscribed',
      subscription_status: 'active',
      current_period_end: 1800000000,
      has_customer: true,
    });
    billingAPI.update.mockResolvedValue({
      data: { ...subscribed, seats: { limit: 5, extra: 2, used: 1 } },
    });
    const wrapper = await mountPage(subscribed);

    await wrapper.find('input[type="number"]').setValue('2');
    await buttonWithText(wrapper, 'BILLING_SETTINGS.SEATS.SAVE').trigger(
      'click'
    );
    await flushPromises();

    expect(billingAPI.update).toHaveBeenCalledWith({
      plan: 'starter',
      interval: 'month',
      extraSeats: 2,
    });
    expect(useAlert).toHaveBeenCalledWith('BILLING_SETTINGS.SEATS.SAVED');
  });

  it('shows why the account is locked', async () => {
    const wrapper = await mountPage(billing({ state: 'locked' }));

    expect(wrapper.text()).toContain('BILLING_SETTINGS.STATUS.LOCKED');
  });
});
