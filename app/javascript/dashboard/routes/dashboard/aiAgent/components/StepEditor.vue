<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import MenuSelect from './MenuSelect.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { MAX_STEP_TEXT } from '../constants/limits';
import { PROVIDER_NAMES, STEP_KINDS } from '../constants/procedures';

const props = defineProps({
  step: { type: Object, required: true },
  number: { type: Number, required: true },
  // 0 for a top-level step, 1 inside a branch, where If is not offered.
  depth: { type: Number, default: 0 },
  messages: { type: Array, default: () => [] },
  // The connected apps, as { provider, name }.
  apps: { type: Array, default: () => [] },
  // Team names of the account.
  teams: { type: Array, default: () => [] },
  canMoveUp: { type: Boolean, default: false },
  canMoveDown: { type: Boolean, default: false },
  canRemove: { type: Boolean, default: true },
});

const emit = defineEmits(['update:step', 'move', 'remove']);
const { t } = useI18n();

const kindOptions = computed(() =>
  STEP_KINDS.filter(kind => props.depth === 0 || kind !== 'condition').map(
    kind => ({
      value: kind,
      label: t(`AI_AGENT.PROCEDURES.KINDS.${kind.toUpperCase()}`),
    })
  )
);

// An app or team that is gone since the step was written stays selectable, so the card never looks blank.
const appOptions = computed(() => {
  const options = props.apps.map(app => ({
    value: app.provider,
    label: app.name,
  }));
  const picked = props.step.tool;
  if (picked && !options.some(option => option.value === picked)) {
    options.push({ value: picked, label: PROVIDER_NAMES[picked] ?? picked });
  }
  return [{ value: '', label: t('AI_AGENT.PROCEDURES.PICK_APP') }, ...options];
});
const teamOptions = computed(() => {
  const names = [...props.teams];
  const picked = props.step.team;
  if (picked && !names.includes(picked)) names.push(picked);
  return [
    { value: '', label: t('AI_AGENT.PROCEDURES.ANY_TEAM') },
    ...names.map(name => ({ value: name, label: name })),
  ];
});

const change = patch => emit('update:step', { ...props.step, ...patch });
</script>

<template>
  <li
    :id="`step-${step.id}`"
    data-test="step"
    class="reset-base list-none m-0 flex flex-col gap-3 p-4 rounded-xl bg-n-solid-1 outline outline-1"
    :class="messages.length ? 'outline-n-ruby-9' : 'outline-n-weak'"
  >
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-heading-3 text-n-slate-12 tabular-nums">
        {{ number }}.
      </span>
      <MenuSelect
        :model-value="step.kind"
        :options="kindOptions"
        :aria-label="t('AI_AGENT.PROCEDURES.STEP_TYPE')"
        @update:model-value="change({ kind: $event })"
      />
      <MenuSelect
        v-if="step.kind === 'tool'"
        :model-value="step.tool ?? ''"
        :options="appOptions"
        :aria-label="t('AI_AGENT.PROCEDURES.APP')"
        @update:model-value="change({ tool: $event || undefined })"
      />
      <MenuSelect
        v-if="step.kind === 'hand_off'"
        :model-value="step.team ?? ''"
        :options="teamOptions"
        :aria-label="t('AI_AGENT.PROCEDURES.TEAM')"
        @update:model-value="change({ team: $event || undefined })"
      />
      <router-link
        v-if="step.kind === 'tool'"
        :to="{ name: 'ai_agent_data', query: { tab: 'connectors' } }"
        class="text-body-main text-n-teal-11 text-pretty"
      >
        {{ t('AI_AGENT.PROCEDURES.CONNECT_APP') }}
      </router-link>
      <div class="flex items-center gap-1 ms-auto">
        <Button
          type="button"
          icon="i-lucide-chevron-up"
          size="xs"
          variant="ghost"
          color="slate"
          :disabled="!canMoveUp"
          :aria-label="t('AI_AGENT.PROCEDURES.MOVE_UP', { number })"
          @click="emit('move', -1)"
        />
        <Button
          type="button"
          icon="i-lucide-chevron-down"
          size="xs"
          variant="ghost"
          color="slate"
          :disabled="!canMoveDown"
          :aria-label="t('AI_AGENT.PROCEDURES.MOVE_DOWN', { number })"
          @click="emit('move', 1)"
        />
        <Button
          type="button"
          icon="i-lucide-trash-2"
          size="xs"
          variant="ghost"
          color="ruby"
          :disabled="!canRemove"
          :aria-label="t('AI_AGENT.PROCEDURES.DELETE_STEP', { number })"
          @click="emit('remove')"
        />
      </div>
    </div>
    <TextArea
      :model-value="step.text"
      auto-height
      show-character-count
      :aria-label="t('AI_AGENT.PROCEDURES.STEP_TEXT')"
      :placeholder="
        t(`AI_AGENT.PROCEDURES.PLACEHOLDERS.${step.kind.toUpperCase()}`)
      "
      :max-length="MAX_STEP_TEXT"
      @update:model-value="change({ text: $event })"
    />
    <slot name="branches" />
    <p
      v-for="message in messages"
      :key="message"
      role="alert"
      class="mb-0 text-label-small text-n-ruby-11 text-pretty"
    >
      {{ message }}
    </p>
  </li>
</template>
