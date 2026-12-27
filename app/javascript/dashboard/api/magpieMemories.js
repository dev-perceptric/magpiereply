/* global axios */
import ApiClient from './ApiClient';

// What Magpie remembers about one customer from their earlier chats.
class MagpieMemoriesAPI extends ApiClient {
  constructor() {
    super('contacts', { accountScoped: true });
  }

  list(contactId) {
    return axios.get(`${this.url}/${contactId}/magpie_memories`);
  }

  save(contactId, id, content) {
    return axios.patch(`${this.url}/${contactId}/magpie_memories/${id}`, {
      content,
    });
  }

  remove(contactId, id) {
    return axios.delete(`${this.url}/${contactId}/magpie_memories/${id}`);
  }
}

export default new MagpieMemoriesAPI();
