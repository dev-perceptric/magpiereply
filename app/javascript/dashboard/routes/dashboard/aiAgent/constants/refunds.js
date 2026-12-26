// How a refund card looks in each status. Its title is AI_AGENT.REFUNDS.STATUS.<status>.
export const REFUND_STATUS = {
  AWAITING_CUSTOMER: 'awaiting_customer',
  AWAITING_APPROVAL: 'awaiting_approval',
  BY_HAND: 'by_hand',
  FAILED: 'failed',
};

const WAITING = { icon: 'i-lucide-hourglass', color: 'text-n-amber-11' };
const DONE = { icon: 'i-lucide-check', color: 'text-n-teal-11' };
const STOPPED = { icon: 'i-lucide-circle-x', color: 'text-n-slate-11' };
const TROUBLE = { icon: 'i-lucide-triangle-alert', color: 'text-n-ruby-11' };

export const REFUND_LOOKS = {
  [REFUND_STATUS.AWAITING_CUSTOMER]: WAITING,
  [REFUND_STATUS.AWAITING_APPROVAL]: WAITING,
  [REFUND_STATUS.BY_HAND]: WAITING,
  settling: WAITING,
  succeeded: DONE,
  already_done: DONE,
  declined: STOPPED,
  rejected: STOPPED,
  expired: STOPPED,
  blocked: TROUBLE,
  [REFUND_STATUS.FAILED]: TROUBLE,
};

// The agent service takes this much.
export const MAX_REFUND_MESSAGE = 1000;
