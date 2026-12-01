/* global axios */
import ApiClient from './ApiClient';

// Settings → Billing: the trial, the plan and the way to Stripe for MagpieReply Cloud.
class BillingAPI extends ApiClient {
  constructor() {
    super('billing', { accountScoped: true });
  }

  show() {
    return axios.get(this.url);
  }

  checkout({ plan, interval }) {
    return axios.post(`${this.url}/checkout`, { plan, interval });
  }

  portal() {
    return axios.post(`${this.url}/portal`);
  }

  update({ plan, interval, extraSeats }) {
    return axios.patch(this.url, { plan, interval, extra_seats: extraSeats });
  }
}

export default new BillingAPI();
