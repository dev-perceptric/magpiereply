// Each kind's own questions, in order. Who sends the replies comes after them on servers with the agent.
export const KIND_STEPS = {
  website: ['address', 'install'],
  email: ['address', 'mailbox'],
};
export const REPLIES_STEP = 'replies';
export const DONE_STEP = 'done';

// How often the last screen looks for the first message.
export const FIRST_MESSAGE_POLL_MS = 5000;
