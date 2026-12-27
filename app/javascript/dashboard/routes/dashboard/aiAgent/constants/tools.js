// Every tool Magpie can use, in the order the agent lists them (TOOL_NAMES).
// `stepTool` links a tool to the procedure steps that use it.
export const TOOLS = [
  {
    name: 'list_recent_charges',
    icon: 'i-lucide-receipt',
    source: 'app',
    app: 'stripe',
    stepTool: 'stripe',
  },
  {
    name: 'stripe_billing',
    icon: 'i-lucide-calendar-sync',
    source: 'app',
    app: 'stripe',
    stepTool: 'stripe',
  },
  {
    name: 'propose_refund',
    icon: 'i-lucide-undo-2',
    source: 'app',
    app: 'stripe',
    stepTool: 'stripe',
  },
  {
    name: 'confirm_refund',
    icon: 'i-lucide-circle-check',
    source: 'app',
    app: 'stripe',
    stepTool: 'stripe',
  },
  {
    name: 'shopify_orders',
    icon: 'i-lucide-shopping-bag',
    source: 'app',
    app: 'shopify',
    stepTool: 'shopify',
  },
  {
    name: 'send_verification_code',
    icon: 'i-lucide-mail-check',
    source: 'built_in',
  },
  {
    name: 'transfer_to_human',
    icon: 'i-lucide-user-round',
    source: 'built_in',
    locked: true,
  },
  {
    name: 'start_procedure',
    icon: 'i-lucide-list-checks',
    source: 'built_in',
  },
  {
    name: 'call_linear',
    icon: 'i-lucide-circle-dot',
    source: 'app',
    app: 'linear',
    stepTool: 'linear',
  },
];

// Chip icons for where a tool comes from.
export const SOURCE_ICONS = {
  built_in: 'i-lucide-box',
  app: 'i-lucide-plug',
  mcp: 'i-lucide-plug-zap',
};
