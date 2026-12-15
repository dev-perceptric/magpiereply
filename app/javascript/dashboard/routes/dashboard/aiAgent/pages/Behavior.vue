<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDebounceFn } from '@vueuse/core';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Input from 'dashboard/components-next/input/Input.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Checkbox from 'dashboard/components-next/checkbox/Checkbox.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

const MAX_NAME = 40;
const MAX_INSTRUCTIONS = 4000;
const MAX_RULES = 10;
const SAVE_DELAY_MS = 800;
const TONES = ['warm', 'neutral', 'formal'];
const PRESET_KEYS = [
  'ASKS_FOR_PERSON',
  'UPSET',
  'BIG_REFUND',
  'NOT_SURE',
  'LEGAL',
];

const { t, locale } = useI18n();
const { reloadNeeds, published, onBeforePublish } = inject('aiAgent');

const presets = computed(() =>
  PRESET_KEYS.map(key => t(`AI_AGENT.BEHAVIOR.HANDOFF.PRESETS.${key}`))
);

const isLoading = ref(true);
const live = ref(null);
const form = ref(null);
const updatedAt = ref(null);
const customRules = ref([]);
const error = ref('');
const isSaving = ref(false);
// The form as the server last had it; only a form that differs from it gets saved.
let savedCopy = '';

const formatNumber = value => new Intl.NumberFormat(locale.value).format(value);
const characterCount = computed(() =>
  t('AI_AGENT.BEHAVIOR.INSTRUCTIONS.COUNT', {
    count: formatNumber(form.value.instructions.length),
    max: formatNumber(MAX_INSTRUCTIONS),
  })
);

const sameRules = (a, b) =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const changed = computed(() => ({
  name: form.value.name !== live.value.name,
  tone: form.value.tone !== live.value.tone,
  instructions: form.value.instructions !== live.value.instructions,
  rules: !sameRules(form.value.handoffRules, live.value.handoff_rules),
}));

const fill = data => {
  live.value = data.live;
  updatedAt.value = data.draft.updated_at;
  form.value = {
    name: data.draft.name,
    tone: data.draft.tone,
    instructions: data.draft.instructions,
    handoffRules: [...data.draft.handoff_rules],
  };
  customRules.value = data.draft.handoff_rules.filter(
    rule => !presets.value.includes(rule)
  );
  savedCopy = JSON.stringify(form.value);
};

const load = async () => {
  error.value = '';
  try {
    const { data } = await aiAgentAPI.behavior();
    fill(data);
  } catch (failure) {
    error.value =
      failure?.response?.data?.error || t('AI_AGENT.BEHAVIOR.ERROR');
  } finally {
    isLoading.value = false;
  }
};

// Sends the form if it differs from what the server has. Answers whether the server now has the form.
const saveOnce = async () => {
  const sending = JSON.stringify(form.value);
  if (sending === savedCopy) return true;
  isSaving.value = true;
  try {
    const { data } = await aiAgentAPI.updateBehavior({
      ...form.value,
      updatedAt: updatedAt.value,
    });
    savedCopy = sending;
    updatedAt.value = data.draft.updated_at;
    live.value = data.live;
    error.value = '';
    reloadNeeds();
    return true;
  } catch (failure) {
    error.value =
      failure?.response?.data?.error || t('AI_AGENT.BEHAVIOR.ERROR');
    return false;
  } finally {
    isSaving.value = false;
  }
};

// One save at a time: a save asked for while another is running waits for it, so it sends the newest version.
let saving = Promise.resolve(true);
const save = () => {
  saving = saving.then(saveOnce);
  return saving;
};

const saveSoon = useDebounceFn(save, SAVE_DELAY_MS);

watch(form, saveSoon, { deep: true });

const hasRule = rule => form.value.handoffRules.includes(rule);
const setRule = (rule, on) => {
  const others = form.value.handoffRules.filter(existing => existing !== rule);
  form.value.handoffRules = on ? [...others, rule] : others;
};

const canAddRule = computed(
  () => form.value.handoffRules.length + 1 <= MAX_RULES
);
const newRule = ref('');
const addRule = () => {
  const rule = newRule.value.trim();
  if (!rule || hasRule(rule) || !canAddRule.value) return;
  customRules.value = [...customRules.value, rule];
  setRule(rule, true);
  newRule.value = '';
};
const removeRule = rule => {
  customRules.value = customRules.value.filter(existing => existing !== rule);
  setRule(rule, false);
};

// Publishing happens in the layout's bar. It saves any edit still waiting first, and stops if that save fails.
// Afterwards only the live copy is fetched again, so the Changed tags clear and the form keeps what was typed.
const refreshLive = async () => {
  try {
    const { data } = await aiAgentAPI.behavior();
    live.value = data.live;
  } catch (failure) {
    error.value =
      failure?.response?.data?.error || t('AI_AGENT.BEHAVIOR.ERROR');
  }
};
watch(published, refreshLive);

let stopFlushing = () => {};
onMounted(() => {
  stopFlushing = onBeforePublish(save);
  load();
});
onBeforeUnmount(() => stopFlushing());
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <header class="flex flex-col gap-1">
      <div class="flex items-center gap-3">
        <h1 class="text-heading-1 text-n-slate-12">
          {{ t('AI_AGENT.BEHAVIOR.TITLE') }}
        </h1>
        <span v-if="isSaving" class="text-label-small text-n-slate-10">
          {{ t('AI_AGENT.BEHAVIOR.SAVING') }}
        </span>
      </div>
      <p class="text-body-para text-n-slate-11">
        {{ t('AI_AGENT.BEHAVIOR.DESCRIPTION') }}
      </p>
    </header>

    <p
      v-if="error"
      role="alert"
      class="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-md bg-n-ruby-2 text-body-main text-n-ruby-11"
    >
      <span class="flex-1">{{ error }}</span>
      <Button
        v-if="form"
        :label="t('AI_AGENT.BEHAVIOR.RELOAD')"
        size="sm"
        variant="faded"
        color="ruby"
        @click="load"
      />
    </p>

    <div v-if="isLoading" class="flex justify-center py-20">
      <Spinner />
    </div>

    <template v-else-if="form">
      <div class="grid gap-6 md:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label
            for="agent-name"
            class="flex items-center gap-2 text-heading-3 text-n-slate-12"
          >
            {{ t('AI_AGENT.BEHAVIOR.NAME.LABEL') }}
            <span
              v-if="changed.name"
              class="px-1.5 rounded-full bg-n-blue-3 text-label-small text-n-blue-11"
            >
              {{ t('AI_AGENT.BEHAVIOR.CHANGED') }}
            </span>
          </label>
          <Input id="agent-name" v-model="form.name" :maxlength="MAX_NAME" />
        </div>

        <fieldset class="flex flex-col gap-1.5">
          <legend
            class="flex items-center gap-2 mb-1.5 text-heading-3 text-n-slate-12"
          >
            {{ t('AI_AGENT.BEHAVIOR.TONE.LABEL') }}
            <span
              v-if="changed.tone"
              class="px-1.5 rounded-full bg-n-blue-3 text-label-small text-n-blue-11"
            >
              {{ t('AI_AGENT.BEHAVIOR.CHANGED') }}
            </span>
          </legend>
          <div
            class="flex rounded-md outline outline-1 outline-n-weak overflow-hidden"
          >
            <button
              v-for="tone in TONES"
              :key="tone"
              type="button"
              :aria-pressed="form.tone === tone"
              class="flex-1 h-9 text-body-main border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-brand"
              :class="
                form.tone === tone
                  ? 'bg-n-blue-3 text-n-blue-11 font-medium'
                  : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
              "
              @click="form.tone = tone"
            >
              {{ t(`AI_AGENT.BEHAVIOR.TONE.${tone.toUpperCase()}`) }}
            </button>
          </div>
        </fieldset>
      </div>

      <div class="flex flex-col gap-1.5">
        <label
          for="agent-instructions"
          class="flex items-center gap-2 text-heading-3 text-n-slate-12"
        >
          {{ t('AI_AGENT.BEHAVIOR.INSTRUCTIONS.LABEL') }}
          <span
            v-if="changed.instructions"
            class="px-1.5 rounded-full bg-n-blue-3 text-label-small text-n-blue-11"
          >
            {{ t('AI_AGENT.BEHAVIOR.CHANGED') }}
          </span>
        </label>
        <p id="agent-instructions-help" class="text-body-main text-n-slate-11">
          {{ t('AI_AGENT.BEHAVIOR.INSTRUCTIONS.HELP') }}
        </p>
        <TextArea
          id="agent-instructions"
          v-model="form.instructions"
          :max-length="MAX_INSTRUCTIONS"
          :placeholder="t('AI_AGENT.BEHAVIOR.INSTRUCTIONS.PLACEHOLDER')"
          min-height="10rem"
          max-height="24rem"
          auto-height
          aria-describedby="agent-instructions-help agent-instructions-count"
        />
        <p
          id="agent-instructions-count"
          class="self-end text-label-small text-n-slate-10"
          aria-live="polite"
        >
          {{ characterCount }}
        </p>
      </div>

      <section class="flex flex-col gap-3" aria-labelledby="handoff-title">
        <h2
          id="handoff-title"
          class="flex items-center gap-2 text-heading-2 text-n-slate-12"
        >
          {{ t('AI_AGENT.BEHAVIOR.HANDOFF.TITLE') }}
          <span
            v-if="changed.rules"
            class="px-1.5 rounded-full bg-n-blue-3 text-label-small text-n-blue-11"
          >
            {{ t('AI_AGENT.BEHAVIOR.CHANGED') }}
          </span>
        </h2>
        <ul
          class="reset-base list-none flex flex-col rounded-md outline outline-1 outline-n-weak divide-y divide-n-weak"
        >
          <li v-for="rule in presets" :key="rule">
            <label
              class="flex items-center gap-3 px-4 py-3 cursor-pointer text-body-main text-n-slate-12"
            >
              <Checkbox
                :model-value="hasRule(rule)"
                @update:model-value="on => setRule(rule, on)"
              />
              {{ rule }}
            </label>
          </li>
          <li
            v-for="rule in customRules"
            :key="rule"
            class="flex items-center gap-3 px-4 py-2"
          >
            <label
              class="flex flex-1 items-center gap-3 cursor-pointer text-body-main text-n-slate-12"
            >
              <Checkbox
                :model-value="hasRule(rule)"
                @update:model-value="on => setRule(rule, on)"
              />
              {{ rule }}
            </label>
            <Button
              icon="i-lucide-x"
              size="xs"
              variant="ghost"
              color="slate"
              :aria-label="t('AI_AGENT.BEHAVIOR.HANDOFF.REMOVE', { rule })"
              @click="removeRule(rule)"
            />
          </li>
        </ul>
        <form v-if="canAddRule" class="flex gap-2" @submit.prevent="addRule">
          <Input
            v-model="newRule"
            class="flex-1"
            :maxlength="200"
            :placeholder="t('AI_AGENT.BEHAVIOR.HANDOFF.NEW_PLACEHOLDER')"
            :aria-label="t('AI_AGENT.BEHAVIOR.HANDOFF.NEW_PLACEHOLDER')"
          />
          <Button
            type="submit"
            icon="i-lucide-plus"
            variant="outline"
            color="slate"
            :label="t('AI_AGENT.BEHAVIOR.HANDOFF.ADD')"
            :disabled="!newRule.trim()"
          />
        </form>
        <p v-else class="text-body-main text-n-slate-11">
          {{ t('AI_AGENT.BEHAVIOR.HANDOFF.FULL', { max: MAX_RULES }) }}
        </p>
      </section>
    </template>
  </div>
</template>
