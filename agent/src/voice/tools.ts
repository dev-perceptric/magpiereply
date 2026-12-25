// The tools a voice agent can use during a call. Cartesia calls them on this service, and every agent shares them:
// Cartesia sends its own agent id with each request, and that says which team the call is for.

export const TOOL_NAMES = ['take_message', 'send_code', 'check_code', 'look_up_account'] as const;
export type ToolName = (typeof TOOL_NAMES)[number];
export const isToolName = (name: string): name is ToolName => (TOOL_NAMES as readonly string[]).includes(name);

export const SECRET_HEADER = 'X-Magpie-Secret';
const TIMEOUT_SECONDS = 10;

interface Input {
  name: string;
  description: string;
  required: boolean;
}

const TOOLS: Record<ToolName, { description: string; inputs: Input[] }> = {
  take_message: {
    description: 'Save a message for the team, so a person can follow up. Use it once per call, after reading the message back.',
    inputs: [
      { name: 'name', description: "The caller's name.", required: true },
      { name: 'phone', description: 'The number to call back, when it differs from the one they are calling from.', required: false },
      { name: 'message', description: 'What the caller needs, in one or two sentences.', required: true },
      { name: 'unanswered_question', description: 'The question you could not answer from what you know, as the caller asked it. Leave it out when there was none.', required: false },
    ],
  },
  send_code: {
    description: 'Email the caller a 6-digit code, to check that the account is theirs. Spell the email back and get a yes first.',
    inputs: [{ name: 'email', description: 'The email address on their account.', required: true }],
  },
  check_code: {
    description: 'Check the 6-digit code the caller reads back from the email.',
    inputs: [{ name: 'code', description: 'The 6 digits, without spaces.', required: true }],
  },
  look_up_account: {
    description: "Look up the caller's own account details. Works only after check_code says the caller is verified.",
    inputs: [{ name: 'lookup', description: 'The name of one lookup from your instructions.', required: true }],
  },
};

export const toolUrl = (publicUrl: string, name: ToolName): string => new URL(`/voice/tools/${name}`, publicUrl).toString();

const variable = (name: string) => ({ type: 'string', dynamic_variable: name });

export function cartesiaTool(name: ToolName, publicUrl: string, secret: string) {
  const { description, inputs } = TOOLS[name];
  return {
    type: 'webhook' as const,
    name,
    description,
    pre_tool_speech: 'auto' as const,
    execution_mode: 'immediate' as const,
    response_timeout_secs: TIMEOUT_SECONDS,
    assignments: [],
    api_schema: {
      url: toolUrl(publicUrl, name),
      method: 'POST' as const,
      request_headers: { [SECRET_HEADER]: { type: 'secret' as const, secret_description: 'MagpieReply shared secret', secret_value: secret } },
      request_body_schema: {
        type: 'object',
        properties: {
          ...Object.fromEntries(inputs.map(input => [input.name, { type: 'string', description: input.description }])),
          // Filled in by Cartesia, so the model can't change them.
          cartesia_agent_id: variable('system__agent_id'),
          caller: variable('system__caller_id'),
          call_id: variable('system__conversation_id'),
        },
        required: inputs.filter(input => input.required).map(input => input.name),
      },
    },
  };
}
export type CartesiaTool = ReturnType<typeof cartesiaTool>;
