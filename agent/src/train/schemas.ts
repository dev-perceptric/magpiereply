import { z } from 'zod';
import { TOOL_NAMES } from './types.js';
import { FIELD_TYPES, MAX_FIELD_DESCRIPTION, type FieldType } from './customer-data.js';
import type { SectionName, SectionValues } from './types.js';

export const MAX_NAME = 40;
export const MAX_GUIDELINES = 40;
export const MAX_GUIDELINE_TITLE = 80;
export const MAX_GUIDELINE_TEXT = 1000;
export const MAX_GUIDANCE_TOTAL = 8000;
export const MAX_CUSTOMER_FIELDS = 30;
export const MAX_LABEL = 60;
export const MAX_ATTRIBUTES = 10;
export const ATTRIBUTE_KEY = /^[a-z][a-z0-9_]{1,29}$/;
export const MIN_VALUES = 2;
export const MAX_VALUES = 12;
export const MAX_VALUE_NAME = 40;
export const MAX_ATTRIBUTE_DESCRIPTION = 300;
export const MAX_VALUE_DESCRIPTION = 200;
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
export const MAX_PERSONA = 500;
export const MAX_COMPANY_SUMMARY = 1000;
export const MIN_STEPS = 2;
export const MAX_AGENT_STEPS = 10;
export const POLICY_LABEL = /^[a-z0-9][a-z0-9_-]{1,29}$/;
const MAX_INBOXES = 500;
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const FIELD = /^(?:channel|(?:attribute|customer):[\p{L}\p{N}_:.-]{1,80})$/u;

const id = z
  .string()
  .regex(
    ID,
    'An id can use letters, numbers, dashes and underscores, 40 characters at most.'
  );
const text = (max: number, message: string) => z.string().max(max, message);
// The empty case gets its own sentence, built from the start of the too-long one ("The name can be ..." gives "The name can't be empty.").
const required = (max: number, tooLong: string) => {
  const label = /^(.+?) (?:can be|is too)/.exec(tooLong)?.[1] ?? 'This';
  return z.string().trim().min(1, `${label} can't be empty.`).max(max, tooLong);
};

function uniqueBy<T>(
  items: T[],
  pick: (item: T) => string,
  message: string,
  ctx: z.RefinementCtx
) {
  const seen = new Set<string>();
  for (const item of items) {
    const value = pick(item);
    if (seen.has(value)) ctx.addIssue({ code: 'custom', message });
    seen.add(value);
  }
}

const basics = z.object({
  name: required(MAX_NAME, `The name can be ${MAX_NAME} characters at most.`),
  tone: z.enum(['warm', 'neutral', 'formal']),
  length: z.enum(['short', 'standard', 'long']),
});

const guidanceItem = z.object({
  id,
  category: z.enum([
    'communication_style',
    'clarification',
    'content_sources',
    'spam',
    'other',
  ]),
  title: required(
    MAX_GUIDELINE_TITLE,
    `A policy title can be ${MAX_GUIDELINE_TITLE} characters at most.`
  ),
  text: required(
    MAX_GUIDELINE_TEXT,
    `A policy can be ${MAX_GUIDELINE_TEXT.toLocaleString('en-US')} characters at most.`
  ),
  enabled: z.boolean(),
  when: text(
    MAX_WHEN,
    `"When" can be ${MAX_WHEN} characters at most.`
  ).default(''),
  weight: z.enum(['low', 'medium', 'high']).default('medium'),
  priority: z
    .number()
    .int()
    .min(0, `Priority runs from 0 to ${MAX_PRIORITY}.`)
    .max(MAX_PRIORITY, `Priority runs from 0 to ${MAX_PRIORITY}.`)
    .default(0),
  labels: z
    .array(
      z
        .string()
        .regex(
          POLICY_LABEL,
          'A label uses lowercase letters, numbers, dashes and underscores (2 to 30 characters).'
        )
    )
    .max(MAX_POLICY_LABELS, `A policy can have ${MAX_POLICY_LABELS} labels at most.`)
    .default([]),
  links: z
    .array(
      z.object({
        kind: z.enum(['needs', 'overrides', 'never_with', 'also_apply']),
        target: id,
      })
    )
    .max(MAX_LINKS, `A policy can have ${MAX_LINKS} links at most.`)
    .default([]),
  observation_ids: z
    .array(id)
    .max(MAX_REFS, `A policy can use ${MAX_REFS} observations at most.`)
    .default([]),
  saved_reply_ids: z
    .array(id)
    .max(MAX_REFS, `A policy can use ${MAX_REFS} saved replies at most.`)
    .default([]),
  raise_effort: z.boolean().default(false),
  review_tools: z.boolean().default(false),
});

// True when following links of one kind from any policy leads back to where it started.
function hasLoop(items: { id: string; links: { kind: string; target: string }[] }[], kind: string) {
  const next = new Map(
    items.map(item => [item.id, item.links.filter(l => l.kind === kind).map(l => l.target)])
  );
  const state = new Map<string, 1 | 2>(); // 1 = on the current path, 2 = done
  const visit = (node: string): boolean => {
    if (state.get(node) === 2) return false;
    if (state.get(node) === 1) return true;
    state.set(node, 1);
    for (const target of next.get(node) ?? []) if (visit(target)) return true;
    state.set(node, 2);
    return false;
  };
  return [...next.keys()].some(visit);
}

const guidance = z
  .object({
    items: z
      .array(guidanceItem)
      .max(
        MAX_GUIDELINES,
        `You can have ${MAX_GUIDELINES} policies at most.`
      ),
  })
  .superRefine((value, ctx) => {
    uniqueBy(value.items, item => item.id, 'Two policies share an id.', ctx);
    if (
      value.items.reduce((total, item) => total + item.text.length, 0) >
      MAX_GUIDANCE_TOTAL
    ) {
      ctx.addIssue({
        code: 'custom',
        message: `Policies can hold ${MAX_GUIDANCE_TOTAL.toLocaleString('en-US')} characters in all.`,
      });
    }
    const ids = new Set(value.items.map(item => item.id));
    for (const item of value.items) {
      for (const link of item.links) {
        if (link.target === item.id) {
          ctx.addIssue({ code: 'custom', message: "A policy can't link to itself." });
        } else if (!ids.has(link.target)) {
          ctx.addIssue({
            code: 'custom',
            message: "A link points to a policy that isn't on this page.",
          });
        }
      }
    }
    if (hasLoop(value.items, 'needs')) {
      ctx.addIssue({
        code: 'custom',
        message: '"Only when" links go in a circle, so none of those policies could apply.',
      });
    }
    if (hasLoop(value.items, 'overrides')) {
      ctx.addIssue({
        code: 'custom',
        message: '"Takes priority over" links go in a circle.',
      });
    }
    // Parlant refuses these three when it builds the agent.
    if (hasLoop(value.items, 'never_with')) {
      ctx.addIssue({
        code: 'custom',
        message: '"Never together with" links go both ways or in a circle. Keep one direction.',
      });
    }
    if (hasLoop(value.items, 'also_apply')) {
      ctx.addIssue({
        code: 'custom',
        message: '"Also apply" links go in a circle.',
      });
    }
    const needsAndNeverWith = value.items.some(item =>
      item.links.some(
        link =>
          link.kind === 'needs' &&
          item.links.some(other => other.kind === 'never_with' && other.target === link.target)
      )
    );
    if (needsAndNeverWith) {
      ctx.addIssue({
        code: 'custom',
        message: 'A policy can\'t use "Only when" and "Never together with" on the same policy.',
      });
    }
  });

const customerData = z.object({
  enabled: z
    .array(required(80, 'A customer field key is too long.'))
    .max(
      MAX_CUSTOMER_FIELDS,
      `Magpie can read ${MAX_CUSTOMER_FIELDS} customer fields at most.`
    ),
  labels: z
    .record(
      z.string(),
      z
        .string()
        .max(MAX_LABEL, `A field name can be ${MAX_LABEL} characters at most.`)
    )
    .refine(
      labels => Object.keys(labels).length <= MAX_CUSTOMER_FIELDS,
      `Magpie can read ${MAX_CUSTOMER_FIELDS} customer fields at most.`
    )
    .default({}),
  fields: z
    .record(
      z.string().max(80, 'A customer field key is too long.'),
      z.object({
        label: required(MAX_LABEL, `A field name can be ${MAX_LABEL} characters at most.`),
        description: text(MAX_FIELD_DESCRIPTION, `A field description can be ${MAX_FIELD_DESCRIPTION} characters at most.`).default(''),
        type: z.enum(FIELD_TYPES as [FieldType, ...FieldType[]]).default('text'),
      })
    )
    .refine(
      fields => Object.keys(fields).length <= MAX_CUSTOMER_FIELDS,
      `Magpie can read ${MAX_CUSTOMER_FIELDS} customer fields at most.`
    )
    .default({}),
});

const attributeValue = z.object({
  name: required(
    MAX_VALUE_NAME,
    `A value name can be ${MAX_VALUE_NAME} characters at most.`
  ),
  description: text(
    MAX_VALUE_DESCRIPTION,
    `A value description can be ${MAX_VALUE_DESCRIPTION} characters at most.`
  ),
});
const attribute = z
  .object({
    key: z
      .string()
      .regex(
        ATTRIBUTE_KEY,
        'An attribute key starts with a letter and uses lowercase letters, numbers and underscores (2 to 30 characters).'
      ),
    name: required(
      MAX_NAME,
      `An attribute name can be ${MAX_NAME} characters at most.`
    ),
    description: text(
      MAX_ATTRIBUTE_DESCRIPTION,
      `An attribute description can be ${MAX_ATTRIBUTE_DESCRIPTION} characters at most.`
    ),
    purpose: z.enum(['escalation', 'routing', 'filtering', 'reporting']),
    values: z
      .array(attributeValue)
      .min(MIN_VALUES, `An attribute needs ${MIN_VALUES} values at least.`)
      .max(MAX_VALUES, `An attribute can have ${MAX_VALUES} values at most.`),
    enabled: z.boolean(),
  })
  .superRefine((value, ctx) =>
    uniqueBy(
      value.values,
      item => item.name.trim().toLowerCase(),
      'An attribute cannot repeat a value name.',
      ctx
    )
  );
const attributes = z
  .object({
    items: z
      .array(attribute)
      .max(
        MAX_ATTRIBUTES,
        `Magpie can track ${MAX_ATTRIBUTES} attributes at most.`
      ),
  })
  .superRefine((value, ctx) =>
    uniqueBy(value.items, item => item.key, 'Two attributes share a key.', ctx)
  );

const condition = z.object({
  field: z.string().regex(FIELD, 'A condition needs a valid field.'),
  op: z.enum(['is', 'is_not', 'contains', 'greater_than', 'less_than']),
  value: text(
    MAX_CONDITION_VALUE,
    `A condition value can be ${MAX_CONDITION_VALUE} characters at most.`
  ),
});
const action = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('hand_off'),
    team_id: z.number().int().positive().nullable(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).nullable(),
  }),
  z.object({ kind: z.literal('stay_silent') }),
]);
const rule = z.object({
  id,
  name: required(
    MAX_RULE_NAME,
    `A rule name can be ${MAX_RULE_NAME} characters at most.`
  ),
  enabled: z.boolean(),
  conditions: z
    .array(condition)
    .min(1, 'A rule needs 1 condition at least.')
    .max(
      MAX_CONDITIONS,
      `A rule can have ${MAX_CONDITIONS} conditions at most.`
    ),
  action,
});
const escalationGuideline = z.object({
  id,
  text: required(
    MAX_ESCALATION_GUIDELINE,
    `An escalation guideline can be ${MAX_ESCALATION_GUIDELINE} characters at most.`
  ),
  enabled: z.boolean(),
});
const escalation = z
  .object({
    rules: z
      .array(rule)
      .max(MAX_RULES, `Escalation can hold ${MAX_RULES} rules at most.`),
    guidance: z
      .array(escalationGuideline)
      .max(
        MAX_ESCALATION_GUIDELINES,
        `Escalation can hold ${MAX_ESCALATION_GUIDELINES} guidelines at most.`
      ),
  })
  .superRefine((value, ctx) => {
    uniqueBy(value.rules, item => item.id, 'Two rules share an id.', ctx);
    uniqueBy(
      value.guidance,
      item => item.id,
      'Two escalation guidelines share an id.',
      ctx
    );
  });

const stepFields = {
  id,
  kind: z.enum(['instruction', 'tool', 'condition', 'hand_off', 'end']),
  text: text(
    MAX_STEP_TEXT,
    `A step can be ${MAX_STEP_TEXT} characters at most.`
  ),
  tool: z.enum(['stripe', 'linear', 'hubspot', 'shopify']).optional(),
  team: z.string().max(MAX_NAME).optional(),
};
const branch = z
  .array(z.looseObject(stepFields))
  .max(
    MAX_BRANCH_STEPS,
    `A branch can have ${MAX_BRANCH_STEPS} steps at most.`
  );
const step = z
  .object({
    ...stepFields,
    then: branch.optional(),
    otherwise: branch.optional(),
  })
  .superRefine((value, ctx) => {
    if (
      value.kind !== 'condition' &&
      (value.then !== undefined || value.otherwise !== undefined)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Only an if/otherwise step can have branches.',
      });
    }
  });
const procedure = z
  .object({
    id,
    title: required(
      MAX_PROCEDURE_TITLE,
      `A procedure title can be ${MAX_PROCEDURE_TITLE} characters at most.`
    ),
    when: text(
      MAX_PROCEDURE_WHEN,
      `"When to use" can be ${MAX_PROCEDURE_WHEN} characters at most.`
    ),
    steps: z
      .array(step)
      .min(1, 'A procedure needs 1 step at least.')
      .max(MAX_STEPS, `A procedure can have ${MAX_STEPS} steps at most.`),
    enabled: z.boolean(),
    inbox_ids: z.union([
      z.literal('all'),
      z.array(z.number().int().positive()).max(MAX_INBOXES),
    ]),
  })
  .superRefine((value, ctx) => {
    uniqueBy(value.steps, item => item.id, 'Two steps share an id.', ctx);
    for (const item of value.steps) {
      uniqueBy(item.then ?? [], child => child.id, 'Two steps share an id.', ctx);
      uniqueBy(item.otherwise ?? [], child => child.id, 'Two steps share an id.', ctx);
    }
    for (const item of value.steps) {
      for (const inner of [item.then ?? [], item.otherwise ?? []]) {
        if (
          inner.some(
            child =>
              (child as { then?: unknown; otherwise?: unknown }).then !==
                undefined ||
              (child as { otherwise?: unknown }).otherwise !== undefined
          )
        ) {
          ctx.addIssue({
            code: 'custom',
            message: 'Branches can go one level deep.',
          });
        }
      }
    }
  });
const procedures = z
  .object({
    items: z
      .array(procedure)
      .max(
        MAX_PROCEDURES,
        `Magpie can follow ${MAX_PROCEDURES} procedures at most.`
      ),
  })
  .superRefine((value, ctx) =>
    uniqueBy(value.items, item => item.id, 'Two procedures share an id.', ctx)
  );

const observation = z.object({
  id,
  title: required(
    MAX_OBSERVATION_TITLE,
    `An observation title can be ${MAX_OBSERVATION_TITLE} characters at most.`
  ),
  condition: required(
    MAX_CONDITION,
    `An observation condition can be ${MAX_CONDITION} characters at most.`
  ),
  enabled: z.boolean(),
});
const observations = z
  .object({
    items: z
      .array(observation)
      .max(MAX_OBSERVATIONS, `Magpie can hold ${MAX_OBSERVATIONS} observations at most.`),
  })
  .superRefine((value, ctx) =>
    uniqueBy(value.items, item => item.id, 'Two observations share an id.', ctx)
  );

const savedReply = z.object({
  id,
  text: required(
    MAX_SAVED_REPLY,
    `A saved reply can be ${MAX_SAVED_REPLY.toLocaleString('en-US')} characters at most.`
  ).refine(
    value => !value.includes('{{') && !value.includes('{%') && !value.includes('{#'),
    "Saved replies can't use {{, {% or {#."
  ),
  observation_ids: z
    .array(id)
    .max(MAX_REFS, `A saved reply can use ${MAX_REFS} observations at most.`),
  enabled: z.boolean(),
});
const savedReplies = z
  .object({
    items: z
      .array(savedReply)
      .max(MAX_SAVED_REPLIES, `Magpie can hold ${MAX_SAVED_REPLIES} saved replies at most.`),
  })
  .superRefine((value, ctx) =>
    uniqueBy(value.items, item => item.id, 'Two saved replies share an id.', ctx)
  );

const glossaryItem = z.object({
  id,
  term: required(MAX_TERM, `A term can be ${MAX_TERM} characters at most.`),
  meaning: required(
    MAX_MEANING,
    `A meaning can be ${MAX_MEANING} characters at most.`
  ),
  synonyms: z
    .array(required(MAX_TERM, `A synonym can be ${MAX_TERM} characters at most.`))
    .max(MAX_SYNONYMS, `A term can have ${MAX_SYNONYMS} synonyms at most.`),
  enabled: z.boolean(),
});
const glossary = z
  .object({
    items: z
      .array(glossaryItem)
      .max(MAX_TERMS, `The glossary can hold ${MAX_TERMS} terms at most.`),
  })
  .superRefine((value, ctx) =>
    uniqueBy(value.items, item => item.id, 'Two glossary terms share an id.', ctx)
  );

const stepsMessage = `Max steps runs from ${MIN_STEPS} to ${MAX_AGENT_STEPS}.`;
const agent = z.object({
  persona: text(MAX_PERSONA, `The persona can be ${MAX_PERSONA} characters at most.`).default(''),
  company_summary: text(
    MAX_COMPANY_SUMMARY,
    `The company summary can be ${MAX_COMPANY_SUMMARY.toLocaleString('en-US')} characters at most.`
  ).default(''),
  effort: z.enum(['low', 'medium', 'high']).default('low'),
  max_steps: z
    .number()
    .int(stepsMessage)
    .min(MIN_STEPS, stepsMessage)
    .max(MAX_AGENT_STEPS, stepsMessage)
    .default(6),
  moderation: z.enum(['off', 'on']).default('off'),
  message_review: z.boolean().default(false),
  tool_review: z.boolean().default(false),
});

const tools = z
  .object({
    consequential: z.array(z.enum(TOOL_NAMES)).default(['propose_refund']),
  })
  .superRefine((value, ctx) => {
    if (value.consequential.includes('transfer_to_human')) {
      ctx.addIssue({
        code: 'custom',
        message: "Handing off to a person can't wait for a check.",
      });
    }
    uniqueBy(value.consequential, name => name, 'A tool is listed twice.', ctx);
  });

export const SCHEMAS = {
  basics,
  guidance,
  customer_data: customerData,
  attributes,
  escalation,
  procedures,
  observations,
  saved_replies: savedReplies,
  glossary,
  agent,
  tools,
} as const;

// One item of each list section, for checking a change before it joins the draft. `escalation` is its guidance lines only.
export const ITEM_SCHEMAS = {
  guidance: guidanceItem,
  observations: observation,
  saved_replies: savedReply,
  glossary: glossaryItem,
  escalation: escalationGuideline,
  procedures: procedure,
} as const;

export function parseSection<S extends SectionName>(
  section: S,
  body: unknown
): { ok: true; value: SectionValues[S] } | { ok: false; error: string } {
  const result = SCHEMAS[section].safeParse(body);
  if (result.success)
    return { ok: true, value: result.data as SectionValues[S] };
  return {
    ok: false,
    error: result.error.issues[0]?.message ?? 'That is not valid.',
  };
}
