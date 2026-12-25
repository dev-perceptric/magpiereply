<script setup>
import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import FieldLabel from '../FieldLabel.vue';
import MenuSelect from '../MenuSelect.vue';
import SectionTitle from '../SectionTitle.vue';

// Something the agent can do in a call, such as end it: when it should, and whether it says something first.
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  maxGuidance: { type: Number, required: true },
});
// { guidance, speech } and, for an action that can be off, { on }. Changed in place, like the rest of the draft.
const action = defineModel({ type: Object, required: true });

const { t } = useI18n();
const id = useId();
const canSwitch = computed(() => 'on' in action.value);
const isOn = computed(() => !canSwitch.value || action.value.on);
const speechOptions = computed(() =>
  ['auto', 'force', 'off'].map(value => ({
    value,
    label: t(`AI_AGENT.VOICE.ACTIONS.SPEECH_OPTIONS.${value.toUpperCase()}`),
  }))
);
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle :icon="icon" :title="title">
      <Switch
        v-if="canSwitch"
        v-model="action.on"
        color="teal"
        class="ms-auto"
        :aria-label="title"
      />
    </SectionTitle>
    <template v-if="isOn">
      <slot />
      <div>
        <FieldLabel
          :for="`${id}-guidance`"
          icon="i-lucide-compass"
          :label="t('AI_AGENT.VOICE.ACTIONS.GUIDANCE')"
          :hint="t('AI_AGENT.VOICE.ACTIONS.GUIDANCE_HINT')"
        />
        <TextArea
          :id="`${id}-guidance`"
          v-model="action.guidance"
          auto-height
          :max-length="maxGuidance"
        />
      </div>
      <div>
        <FieldLabel
          :for="`${id}-speech`"
          icon="i-lucide-message-circle"
          :label="t('AI_AGENT.VOICE.ACTIONS.SPEECH')"
          :hint="t('AI_AGENT.VOICE.ACTIONS.SPEECH_HINT')"
        />
        <MenuSelect
          :id="`${id}-speech`"
          v-model="action.speech"
          :options="speechOptions"
        />
      </div>
    </template>
  </section>
</template>
