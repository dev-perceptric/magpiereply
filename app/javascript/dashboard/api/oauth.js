/* global axios */

const CONSENT_URL = '/oauth/authorize';

// `request` is the AI app's own query. Each answer says where the browser goes next.
export default {
  getDetails: request =>
    axios.get(`${CONSENT_URL}/details`, { params: request }),
  allow: request => axios.post(CONSENT_URL, request),
  deny: request => axios.delete(CONSENT_URL, { data: request }),
};
