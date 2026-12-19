// Mirrors the limits the agent service enforces on Train sections.
export const MAX_GUIDELINES = 40;
export const MAX_GUIDELINE_TITLE = 80;
export const MAX_GUIDELINE_TEXT = 1000;
export const MAX_GUIDANCE_TOTAL = 8000;
export const MAX_AGENT_NAME = 40;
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
// The note on a publish; the dialog stops typing here.
export const MAX_RELEASE_NOTE = 300;
