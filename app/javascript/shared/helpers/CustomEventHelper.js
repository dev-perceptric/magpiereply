export const createEvent = ({ eventName, data = null }) => {
  let event;
  if (typeof window.CustomEvent === 'function') {
    event = new CustomEvent(eventName, { detail: data });
  } else {
    event = document.createEvent('CustomEvent');
    event.initCustomEvent(eventName, false, false, data);
  }
  return event;
};

// Events go out under the MagpieReply name too. Sites that listen for the older name keep working.
export const dispatchWindowEvent = ({ eventName, data }) => {
  window.dispatchEvent(createEvent({ eventName, data }));
  if (eventName.startsWith('chatwoot:')) {
    const currentName = eventName.replace('chatwoot:', 'magpiereply:');
    window.dispatchEvent(createEvent({ eventName: currentName, data }));
  }
};
