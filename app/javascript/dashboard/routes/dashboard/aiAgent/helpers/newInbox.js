import InboxMembersAPI from 'dashboard/api/inboxMembers';
import { WIDGET_COLOR } from '../constants/setupWizard';
import { hostOf } from './websiteAddress';

// Administrators see every inbox, so setup goes on even when this fails.
export const joinInbox = (inboxId, userId) =>
  InboxMembersAPI.update({ inboxId, agentList: [userId] }).catch(() => {});

export const createWebsiteInbox = async (store, userId, url) => {
  const created = await store.dispatch('inboxes/createWebsiteChannel', {
    name: hostOf(url),
    greeting_enabled: false,
    greeting_message: '',
    channel: {
      type: 'web_widget',
      website_url: url,
      widget_color: WIDGET_COLOR,
      welcome_title: '',
      welcome_tagline: '',
    },
  });
  await joinInbox(created.id, userId);
  return created;
};
