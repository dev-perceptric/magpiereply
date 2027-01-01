// Mirrors the limits the agent service enforces on Train sections.
export const MAX_GUIDELINES = 40;
export const MAX_GUIDELINE_TITLE = 80;
export const MAX_GUIDELINE_TEXT = 1000;
export const MAX_GUIDANCE_TOTAL = 8000;
export const MAX_WHEN = 300;
export const MAX_POLICY_LABELS = 5;
export const MAX_LINKS = 5;
export const MAX_REFS = 5;
export const MAX_PRIORITY = 10;
export const MAX_OBSERVATIONS = 40;
export const MAX_OBSERVATION_TITLE = 80;
export const MAX_CONDITION = 300;
export const MAX_SAVED_REPLIES = 50;
export const MAX_SAVED_REPLY = 1000;
export const MAX_TERMS = 100;
export const MAX_TERM = 60;
export const MAX_MEANING = 300;
export const MAX_SYNONYMS = 10;
// Same pattern the agent checks.
export const POLICY_LABEL = /^[a-z0-9][a-z0-9_-]{1,29}$/;
export const MAX_AGENT_NAME = 40;
export const MAX_PERSONA = 500;
export const MAX_COMPANY_SUMMARY = 1000;
export const MIN_STEPS = 2;
export const MAX_AGENT_STEPS = 10;
export const MAX_SNIPPET_TITLE = 120;
export const MAX_SNIPPET_BODY = 5000;
export const MAX_CUSTOMER_FIELDS = 30;
export const MAX_ATTRIBUTES = 10;
export const MIN_VALUES = 2;
export const MAX_VALUES = 12;
export const MAX_ATTRIBUTE_NAME = 40;
export const MAX_ATTRIBUTE_KEY = 30;
export const MAX_ATTRIBUTE_DESCRIPTION = 300;
export const MAX_VALUE_NAME = 40;
export const MAX_VALUE_DESCRIPTION = 200;
// Same pattern the agent checks.
export const ATTRIBUTE_KEY = /^[a-z][a-z0-9_]{1,29}$/;
export const MAX_RULES = 20;
export const MAX_CONDITIONS = 5;
export const MAX_RULE_NAME = 60;
export const MAX_CONDITION_VALUE = 200;
export const MAX_ESCALATION_GUIDELINES = 20;
export const MAX_ESCALATION_GUIDELINE = 500;
export const MAX_PROCEDURES = 20;
export const MAX_PROCEDURE_TITLE = 80;
export const MAX_PROCEDURE_WHEN = 300;
export const MAX_STEPS = 30;
export const MAX_BRANCH_STEPS = 10;
export const MAX_STEP_TEXT = 500;
// The agent refuses a team name longer than this.
export const MAX_TEAM_NAME = 40;
export const MAX_QUESTION = 500;
export const MAX_EXPECTED = 1000;
export const MAX_MCP_KEY_NAME = 60;
export const MCP_KEY_DAYS = [30, 90, 365];
export const DEFAULT_MCP_KEY_DAYS = 90;
// The note on a publish; the dialog stops typing here.
export const MAX_RELEASE_NOTE = 300;
// A list shows its "3 of 50" count only from this share of its limit, when it matters.
export const COUNT_FROM_SHARE = 0.8;
// An answer has to be short enough to say out loud.
export const MAX_ANSWER = 1000;
export const MAX_CUSTOMER_MESSAGE = 500;
