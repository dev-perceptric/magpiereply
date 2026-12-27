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
    ai_conversations: 300,
    staff_uses: 300,
    price: { month: 49, year: 528 },
  },
  {
    name: 'growth',
    ai_conversations: 1000,
    staff_uses: 1000,
    price: { month: 149, year: 1608 },
  },
  {
    name: 'business',
    ai_conversations: 3000,
    staff_uses: 3000,
    price: { month: 399, year: 4308 },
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
  ai_conversations: { limit: 300, used: 12, resets_at: 1800000000 },
  plans,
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

  it('shows the trial with every plan to choose from', async () => {
    const wrapper = await mountPage(billing());

    expect(wrapper.text()).toContain('BILLING_SETTINGS.STATUS.TRIALING');
    expect(wrapper.text()).toContain('$49');
    expect(wrapper.text()).toContain('$149');
    expect(wrapper.text()).toContain('$399');
    expect(wrapper.text()).toContain('12 / 300');
    expect(wrapper.text()).not.toContain(
      'BILLING_SETTINGS.USAGE.LIMIT_REACHED'
    );
    expect(buttonWithText(wrapper, 'BILLING_SETTINGS.MANAGE')).toBeUndefined();
  });

  it('shows yearly prices per month', async () => {
    const wrapper = await mountPage(billing());

    await buttonWithText(wrapper, 'BILLING_SETTINGS.INTERVAL.YEARLY').trigger(
      'click'
    );

    expect(wrapper.text()).toContain('$44');
    expect(wrapper.text()).toContain('$134');
    expect(wrapper.text()).toContain('$359');
  });

  it('sends the administrator to Stripe Checkout for the chosen plan', async () => {
    billingAPI.checkout.mockResolvedValue({
      data: { url: 'https://checkout.stripe.com/c/pay/cs_1' },
    });
    const wrapper = await mountPage(billing());

    await wrapper.findAll('button').at(-1).trigger('click');
    await flushPromises();

    expect(billingAPI.checkout).toHaveBeenCalledWith({
      plan: 'business',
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

  it('switches a subscription to another plan after a confirmation', async () => {
    const subscribed = billing({
      state: 'subscribed',
      subscription_status: 'active',
      current_period_end: 1800000000,
      has_customer: true,
    });
    billingAPI.update.mockResolvedValue({
      data: { ...subscribed, plan: 'growth' },
    });
    const wrapper = await mountPage(subscribed);

    await buttonWithText(wrapper, 'BILLING_SETTINGS.PLANS.SWITCH').trigger(
      'click'
    );
    expect(billingAPI.update).not.toHaveBeenCalled();
    wrapper.findComponent('.switch-dialog').vm.$emit('confirm');
    await flushPromises();

    expect(billingAPI.update).toHaveBeenCalledWith({
      plan: 'growth',
      interval: 'month',
    });
    expect(useAlert).toHaveBeenCalledWith('BILLING_SETTINGS.PLANS.SWITCHED');
  });

  it("says when the month's AI conversations are used up", async () => {
    const wrapper = await mountPage(
      billing({
        ai_conversations: { limit: 300, used: 301, resets_at: 1800000000 },
      })
    );

    expect(wrapper.text()).toContain('BILLING_SETTINGS.USAGE.LIMIT_REACHED');
  });

  it('shows a free account its use without a limit or plans', async () => {
    const wrapper = await mountPage(
      billing({
        state: 'exempt',
        ai_conversations: { limit: null, used: 4200, resets_at: 1800000000 },
      })
    );

    expect(wrapper.text()).toContain('4,200');
    expect(wrapper.text()).not.toContain('4200 /');
    expect(wrapper.text()).not.toContain('$49');
    expect(wrapper.text()).not.toContain('LIMIT_REACHED');
  });

  it('shows why the account is locked', async () => {
    const wrapper = await mountPage(billing({ state: 'locked' }));

    expect(wrapper.text()).toContain('BILLING_SETTINGS.STATUS.LOCKED');
  });
});
