<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import MagpieActionCard from './MagpieActionCard.vue';

// The conversation's refunds and changes, above the reply box.
const props = defineProps({
  conversationId: { type: Number, required: true },
  // Every step of one comes with a message or a note, so a new one means it's time to look again.
  lastMessageId: { type: Number, default: 0 },
});

const { t } = useI18n();
const actions = ref([]);
const pending = ref({});

const load = async () => {
  const id = props.conversationId;
  try {
    const { data } = await aiAgentAPI.actions(id);
    if (id === props.conversationId) actions.value = data.actions;
  } catch {
    // The inbox works the same without them.
    if (id === props.conversationId) actions.value = [];
  }
};

watch(
  () => props.conversationId,
  () => {
    actions.value = [];
    load();
  },
  { immediate: true }
);
watch(() => props.lastMessageId, load);

const decide = async (action, { decision, customerMessage }) => {
  const { conversationId } = props;
  pending.value = { id: action.id, decision };
  try {
    const { data } = await aiAgentAPI.decideAction(action.id, decision, {
      conversationId,
      fingerprint: action.fingerprint,
      customerMessage,
    });
    if (conversationId !== props.conversationId) return;
    actions.value = actions.value.map(known =>
      known.id === data.action.id ? data.action : known
    );
  } catch (failure) {
    useAlert(failure?.response?.data?.error || t('AI_AGENT.REFUNDS.ERROR'));
    // Someone else may have decided, or the answer got lost after it went through.
    await load();
  } finally {
    pending.value = {};
  }
};
</script>

<template>
  <div
    v-if="actions.length"
    class="flex flex-col gap-2 mx-2 mt-2 max-h-[50vh] overflow-y-auto p-px"
  >
    <MagpieActionCard
      v-for="action in actions"
      :key="action.id"
      :action="action"
      :pending="pending.id === action.id ? pending.decision : ''"
      @decide="decide(action, $event)"
    />
  </div>
</template>
