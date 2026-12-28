/* global axios */
import ApiClient from './ApiClient';

// Settings → Billing: the trial, the plan, credits and the way to Stripe for MagpieReply Cloud.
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

  buyCredits() {
    return axios.post(`${this.url}/credits`);
  }

  portal() {
    return axios.post(`${this.url}/portal`);
  }

  update({ plan, interval }) {
    return axios.patch(this.url, { plan, interval });
  }
}

export default new BillingAPI();
