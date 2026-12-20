// Each Train section as the agent stores it, with the sidebar page that edits it:
// the key under AI_AGENT.NAV and the page's icon. Name, tone and length (basics)
// are edited on the Guidance page.
export const TRAIN_SECTIONS = {
  basics: { key: 'GUIDANCE', icon: 'i-lucide-compass' },
  guidance: { key: 'GUIDANCE', icon: 'i-lucide-compass' },
  observations: { key: 'OBSERVATIONS', icon: 'i-lucide-eye' },
  saved_replies: { key: 'SAVED_REPLIES', icon: 'i-lucide-quote' },
  glossary: { key: 'GLOSSARY', icon: 'i-lucide-book-a' },
  agent: { key: 'AGENT', icon: 'i-lucide-bot' },
  tools: { key: 'TOOLS', icon: 'i-lucide-wrench' },
  customer_data: { key: 'DATA', icon: 'i-lucide-database' },
  attributes: { key: 'ATTRIBUTES', icon: 'i-lucide-tags' },
  escalation: { key: 'ESCALATION', icon: 'i-lucide-arrow-up-right' },
  procedures: { key: 'PROCEDURES', icon: 'i-lucide-list-checks' },
};
