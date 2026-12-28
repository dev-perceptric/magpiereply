import { ref } from 'vue';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';

// The account's voice agents and phone numbers. The menu, the Agents page and the inbox share one copy.
const status = ref(null);
const agents = ref([]);
const numbers = ref([]);
// Out of credits: voice agents only take messages and put callers through.
const limited = ref(false);

const load = async () => {
  try {
    const { data } = await voiceAgentsAPI.overview();
    status.value = data.status;
    agents.value = data.agents;
    numbers.value = data.numbers;
    limited.value = Boolean(data.limited);
  } catch {
    // With no answer, voice stays out of the way and the chat agent works as before.
    status.value = status.value ?? 'not_set_up';
  }
};

export const useVoiceAgents = () => ({
  status,
  agents,
  numbers,
  limited,
  load,
});
