<script setup>
import { computed, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import InlineEditor from './InlineEditor.vue';
import FieldLabel from './FieldLabel.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import MenuSelect from './MenuSelect.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { newId } from '../constants/ids';
import { POLICY_SAMPLES, SAMPLES_SHOWN } from '../constants/policySamples';
import {
  MAX_GUIDELINE_TEXT,
  MAX_GUIDELINE_TITLE,
  MAX_LINKS,
  MAX_POLICY_LABELS,
  MAX_PRIORITY,
  MAX_REFS,
  MAX_WHEN,
  POLICY_LABEL,
} from '../constants/limits';

const props = defineProps({
  // An existing guideline, or null for a new one in `category`.
  item: { type: Object, default: null },
  category: { type: String, required: true },
  // The other policies, for the links.
  policies: { type: Array, default: () => [] },
  // Observations and saved replies to pick from: { id, title, enabled }.
  // null while that section hasn't loaded; ids are kept untouched until then.
  observations: { type: Array, default: null },
  savedReplies: { type: Array, default: null },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();
// Two of these can be open at once while reviewing AI drafts, so each one's fields get their own ids.
const uid = useId();

const panelRef = ref(null);
const id = props.item?.id ?? newId();
const title = ref(props.item?.title ?? '');
const when = ref(props.item?.when ?? '');
const text = ref(props.item?.text ?? '');
const enabled = ref(props.item?.enabled ?? true);
const weight = ref(props.item?.weight ?? 'medium');
const priority = ref(props.item?.priority ?? 0);
const raiseEffort = ref(props.item?.raise_effort ?? false);
const reviewTools = ref(props.item?.review_tools ?? false);
const labelsText = ref((props.item?.labels ?? []).join(', '));
// Ids of deleted items are dropped; switched-off ones stay.
const offered = (ids, list) =>
  list ? (ids ?? []).filter(i => list.some(o => o.id === i)) : [...(ids ?? [])];
const observationIds = ref(
  offered(props.item?.observation_ids, props.observations)
);
const savedReplyIds = ref(
  offered(props.item?.saved_reply_ids, props.savedReplies)
);
const atLimit = (ids, refId) => ids.length >= MAX_REFS && !ids.includes(refId);
// Links to policies that are gone are dropped, or the save would be refused.
const links = ref(
  (props.item?.links ?? [])
    .filter(link => props.policies.some(p => p.id === link.target))
    .map(link => ({ ...link }))
);

// Starter examples for a new policy. They show until the title or text has words,
// so a click never replaces something the person wrote.
const sampleKey = key =>
  `AI_AGENT.GUIDANCE.SAMPLES.${props.category.toUpperCase()}.${key}`;
const samples = (POLICY_SAMPLES[props.category] ?? []).map(key => ({
  key,
  title: t(`${sampleKey(key)}.TITLE`),
  text: t(`${sampleKey(key)}.TEXT`),
}));
const showAllSamples = ref(false);
const showSamples = computed(
  () =>
    !props.item && samples.length && !title.value.trim() && !text.value.trim()
);
const shownSamples = computed(() =>
  showAllSamples.value ? samples : samples.slice(0, SAMPLES_SHOWN)
);
const useSample = sample => {
  title.value = sample.title;
  text.value = sample.text;
};

const LINK_KINDS = ['needs', 'overrides', 'never_with', 'also_apply'];
const WEIGHTS = ['low', 'medium', 'high'];
const weightOptions = WEIGHTS.map(value => ({
  value,
  label: t(`AI_AGENT.GUIDANCE.EDITOR.WEIGHTS.${value.toUpperCase()}`),
}));
const priorityOptions = Array.from({ length: MAX_PRIORITY + 1 }, (_, n) => ({
  value: n,
  label: String(n),
}));
const kindOptions = LINK_KINDS.map(value => ({
  value,
  label: t(`AI_AGENT.GUIDANCE.EDITOR.LINK_KINDS.${value.toUpperCase()}`),
}));
const policyOptions = computed(() =>
  props.policies
    .filter(p => p.id !== id)
    .map(p => ({ value: p.id, label: p.title }))
);

const fmt = n => n.toLocaleString();
const countLabel = computed(() =>
  t('AI_AGENT.GUIDANCE.EDITOR.COUNT', {
    count: fmt(text.value.length),
    max: fmt(MAX_GUIDELINE_TEXT),
  })
);

const labels = computed(() =>
  labelsText.value
    .split(',')
    .map(l => l.trim())
    .filter(Boolean)
);
const tooManyLabels = computed(() => labels.value.length > MAX_POLICY_LABELS);
const badLabel = computed(() => labels.value.some(l => !POLICY_LABEL.test(l)));
const labelsInvalid = computed(() => tooManyLabels.value || badLabel.value);
const labelsMessage = computed(() => {
  if (tooManyLabels.value) return t('AI_AGENT.GUIDANCE.EDITOR.LABELS_MAX');
  if (badLabel.value) return t('AI_AGENT.GUIDANCE.EDITOR.LABEL_INVALID');
  return t('AI_AGENT.GUIDANCE.EDITOR.LABELS_HINT');
});
const invalid = computed(
  () =>
    !title.value.trim() ||
    !text.value.trim() ||
    title.value.length > MAX_GUIDELINE_TITLE ||
    text.value.length > MAX_GUIDELINE_TEXT ||
    when.value.length > MAX_WHEN ||
    labelsInvalid.value
);

const switches = [
  { key: 'RAISE_EFFORT', model: raiseEffort, icon: 'i-lucide-brain' },
  { key: 'REVIEW_TOOLS', model: reviewTools, icon: 'i-lucide-shield-check' },
];

const addLink = () =>
  links.value.push({ kind: 'needs', target: policyOptions.value[0]?.value });
const removeLink = index => links.value.splice(index, 1);

const submit = () => {
  if (invalid.value) return;
  emit('save', {
    id,
    category: props.item?.category ?? props.category,
    title: title.value.trim(),
    when: when.value.trim(),
    text: text.value.trim(),
    enabled: enabled.value,
    weight: weight.value,
    priority: Number(priority.value),
    raise_effort: raiseEffort.value,
    review_tools: reviewTools.value,
    labels: labels.value,
    links: links.value.filter(l => l.target),
    observation_ids: observationIds.value,
    saved_reply_ids: savedReplyIds.value,
  });
};

onMounted(() => panelRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="panelRef"
    icon="i-lucide-compass"
    :title="
      item
        ? t('AI_AGENT.GUIDANCE.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.GUIDANCE.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form
      :id="`policy-form-${uid}`"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <div
        v-if="showSamples"
        class="flex flex-wrap items-center gap-2"
        role="group"
        :aria-label="t('AI_AGENT.GUIDANCE.SAMPLES_LABEL')"
      >
        <span
          class="i-lucide-sparkles size-4 shrink-0 text-n-teal-10"
          :title="t('AI_AGENT.GUIDANCE.SAMPLES_LABEL')"
          aria-hidden="true"
        />
        <button
          v-for="sample in shownSamples"
          :key="sample.key"
          type="button"
          class="reset-base h-7 px-2.5 rounded-lg bg-n-alpha-1 text-label-small text-n-slate-12 transition-colors hover:bg-n-alpha-2 active:scale-[0.98] text-pretty"
          @click="useSample(sample)"
        >
          {{ sample.title }}
        </button>
        <button
          v-if="!showAllSamples && samples.length > SAMPLES_SHOWN"
          type="button"
          class="reset-base h-7 px-2 rounded-lg text-label-small text-n-slate-11 transition-colors hover:bg-n-alpha-1 text-pretty"
          @click="showAllSamples = true"
        >
          {{
            t('AI_AGENT.GUIDANCE.MORE_SAMPLES', {
              count: samples.length - SAMPLES_SHOWN,
            })
          }}
        </button>
      </div>
      <div>
        <FieldLabel
          :for="`policy-title-${uid}`"
          icon="i-lucide-type"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.TITLE')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.TITLE_HINT')"
        />
        <Input
          :id="`policy-title-${uid}`"
          v-model="title"
          :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.TITLE')"
          :maxlength="MAX_GUIDELINE_TITLE"
        />
      </div>
      <div>
        <FieldLabel
          :for="`policy-when-${uid}`"
          icon="i-lucide-clock"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.WHEN')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.WHEN_HINT')"
        />
        <TextArea
          :id="`policy-when-${uid}`"
          v-model="when"
          auto-height
          :placeholder="t('AI_AGENT.GUIDANCE.EDITOR.WHEN_HINT')"
          :max-length="MAX_WHEN"
          :message-type="when.length > MAX_WHEN ? 'error' : 'info'"
        />
      </div>
      <div class="flex flex-col gap-1">
        <FieldLabel
          :for="`policy-do-${uid}`"
          icon="i-lucide-circle-check"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.TEXT')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.TEXT_HINT')"
        />
        <TextArea
          :id="`policy-do-${uid}`"
          v-model="text"
          auto-height
          :max-length="MAX_GUIDELINE_TEXT"
          :message-type="text.length > MAX_GUIDELINE_TEXT ? 'error' : 'info'"
        />
        <span
          class="text-label-small tabular-nums text-end text-pretty"
          :class="
            text.length > MAX_GUIDELINE_TEXT
              ? 'text-n-ruby-11'
              : 'text-n-slate-10'
          "
        >
          {{ countLabel }}
        </span>
      </div>
      <div class="flex gap-4">
        <div>
          <FieldLabel
            icon="i-lucide-gauge"
            :label="t('AI_AGENT.GUIDANCE.EDITOR.WEIGHT')"
            :hint="t('AI_AGENT.GUIDANCE.EDITOR.WEIGHT_HINT')"
          />
          <MenuSelect
            v-model="weight"
            :options="weightOptions"
            :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.WEIGHT')"
          />
        </div>
        <div>
          <FieldLabel
            icon="i-lucide-arrow-up-narrow-wide"
            :label="t('AI_AGENT.GUIDANCE.EDITOR.PRIORITY')"
            :hint="t('AI_AGENT.GUIDANCE.EDITOR.PRIORITY_HINT')"
          />
          <MenuSelect
            v-model="priority"
            :options="priorityOptions"
            :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.PRIORITY')"
          />
        </div>
      </div>
      <div v-for="sw in switches" :key="sw.key" class="flex items-center gap-2">
        <Switch
          v-model="sw.model.value"
          color="teal"
          :aria-label="t(`AI_AGENT.GUIDANCE.EDITOR.${sw.key}`)"
        />
        <FieldLabel
          class="!mb-0"
          :icon="sw.icon"
          :label="t(`AI_AGENT.GUIDANCE.EDITOR.${sw.key}`)"
          :hint="t(`AI_AGENT.GUIDANCE.EDITOR.${sw.key}_HINT`)"
        />
      </div>
      <div>
        <FieldLabel
          :for="`policy-labels-${uid}`"
          icon="i-lucide-tag"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.LABELS')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.LABELS_HINT')"
        />
        <Input
          :id="`policy-labels-${uid}`"
          v-model="labelsText"
          :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.LABELS')"
          :message="labelsInvalid ? labelsMessage : ''"
          :message-type="labelsInvalid ? 'error' : 'info'"
        />
      </div>
      <fieldset class="flex flex-col gap-2 p-0 m-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-eye"
            :label="t('AI_AGENT.GUIDANCE.EDITOR.OBSERVATIONS')"
            :hint="t('AI_AGENT.GUIDANCE.EDITOR.OBSERVATIONS_HINT')"
          />
        </legend>
        <p
          v-if="observations && !observations.length"
          class="mb-0 text-body-main text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.GUIDANCE.EDITOR.OBSERVATIONS_EMPTY') }}
        </p>
        <label
          v-for="o in observations ?? []"
          :key="o.id"
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <input
            v-model="observationIds"
            type="checkbox"
            class="m-0"
            :value="o.id"
            :disabled="atLimit(observationIds, o.id)"
          />
          {{ o.title }}
          <span v-if="!o.enabled" class="text-n-slate-10">
            {{ t('AI_AGENT.GUIDANCE.EDITOR.OFF') }}
          </span>
        </label>
      </fieldset>
      <fieldset class="flex flex-col gap-2 p-0 m-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-quote"
            :label="t('AI_AGENT.GUIDANCE.EDITOR.SAVED_REPLIES')"
            :hint="t('AI_AGENT.GUIDANCE.EDITOR.SAVED_REPLIES_HINT')"
          />
        </legend>
        <p
          v-if="savedReplies && !savedReplies.length"
          class="mb-0 text-body-main text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.GUIDANCE.EDITOR.SAVED_REPLIES_EMPTY') }}
        </p>
        <label
          v-for="r in savedReplies ?? []"
          :key="r.id"
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <input
            v-model="savedReplyIds"
            type="checkbox"
            class="m-0"
            :value="r.id"
            :disabled="atLimit(savedReplyIds, r.id)"
          />
          <span class="truncate">{{ r.title }}</span>
          <span v-if="!r.enabled" class="text-n-slate-10 shrink-0">
            {{ t('AI_AGENT.GUIDANCE.EDITOR.OFF') }}
          </span>
        </label>
      </fieldset>
      <div class="flex flex-col gap-2">
        <FieldLabel
          icon="i-lucide-link-2"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.LINKS')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.LINKS_HINT')"
        />
        <div
          v-for="(link, index) in links"
          :key="index"
          class="flex items-center gap-2"
        >
          <MenuSelect
            v-model="link.kind"
            :options="kindOptions"
            :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.LINK_KIND')"
          />
          <MenuSelect
            v-model="link.target"
            :options="policyOptions"
            :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.LINK_POLICY')"
          />
          <Button
            type="button"
            icon="i-lucide-x"
            size="sm"
            variant="ghost"
            color="slate"
            :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.REMOVE_LINK')"
            @click="removeLink(index)"
          />
        </div>
        <div>
          <Button
            color="teal"
            type="button"
            icon="i-lucide-plus"
            :label="t('AI_AGENT.GUIDANCE.EDITOR.ADD_LINK')"
            size="sm"
            variant="faded"
            :disabled="links.length >= MAX_LINKS || !policyOptions.length"
            @click="addLink"
          />
        </div>
      </div>
      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.ON')"
          :hint="t('AI_AGENT.GUIDANCE.EDITOR.ON_HINT')"
        />
      </div>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <Button
          type="button"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.CANCEL')"
          variant="faded"
          color="slate"
          @click="panelRef?.close()"
        />
        <Button
          color="teal"
          type="submit"
          :form="`policy-form-${uid}`"
          :label="t('AI_AGENT.GUIDANCE.EDITOR.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </InlineEditor>
</template>
