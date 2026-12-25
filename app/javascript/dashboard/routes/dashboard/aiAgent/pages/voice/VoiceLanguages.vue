<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Flag from 'dashboard/components-next/flag/Flag.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import TagInput from 'dashboard/components-next/taginput/TagInput.vue';
import ActionMenu from '../../components/ActionMenu.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import MenuSelect from '../../components/MenuSelect.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import { languageCountry, languageName, regionName } from '../../constants/voice';

const { t, locale } = useI18n();
const { draft, options } = inject('voiceAgent');

const nameOf = code => languageName(code, locale.value);
const isFull = computed(
  () => draft.value.languages.length >= options.value.max_languages
);
const addable = computed(() =>
  options.value.languages
    .filter(code => !draft.value.languages.includes(code))
    .map(code => ({ value: code, label: nameOf(code) }))
    .sort((a, b) => a.label.localeCompare(b.label))
);

const BLANK = { region: '', voice: '', greeting: '' };
const settingOf = code => draft.value.language_settings[code] ?? BLANK;
const setSetting = (code, change) => {
  draft.value.language_settings = {
    ...draft.value.language_settings,
    [code]: { ...settingOf(code), ...change },
  };
};

const add = code => {
  draft.value.languages = [...draft.value.languages, code];
};
const menuItems = computed(() => [
  {
    label: t('AI_AGENT.VOICE.LANGUAGES.MAKE_MAIN'),
    action: 'main',
    icon: 'i-lucide-star',
  },
  {
    label: t('AI_AGENT.TRAIN_LIST.DELETE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
const onMenu = (action, code) => {
  const others = draft.value.languages.filter(known => known !== code);
  draft.value.languages = action === 'main' ? [code, ...others] : others;
};

const regionOptions = code => {
  const regions = options.value.regions.filter(region =>
    region.startsWith(`${code}-`)
  );
  return [
    { value: '', label: t('AI_AGENT.VOICE.AUTOMATIC') },
    ...regions.map(value => ({
      value,
      label: regionName(value, locale.value),
    })),
  ];
};
const voiceOptions = code => [
  { value: '', label: t('AI_AGENT.VOICE.LANGUAGES.SAME_VOICE') },
  ...options.value.voices
    .filter(voice => voice.languages.includes(code))
    .map(voice => ({
      value: voice.id,
      label: [voice.name, voice.accent].filter(Boolean).join(' · '),
    })),
];
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.LANGUAGES')" />

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-languages"
        :title="t('AI_AGENT.VOICE.LANGUAGES.SPOKEN')"
      >
        <MenuSelect
          :key="draft.languages.length"
          class="ms-auto"
          :model-value="null"
          :aria-label="t('AI_AGENT.VOICE.LANGUAGES.ADD')"
          :placeholder="t('AI_AGENT.VOICE.LANGUAGES.ADD')"
          :options="addable"
          :disabled="isFull"
          @change="add"
        />
      </SectionTitle>
      <ul
        class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
      >
        <li
          v-for="(code, index) in draft.languages"
          :key="code"
          class="flex flex-col gap-3 py-4"
          data-test="language"
        >
          <div class="flex items-center gap-2.5 min-h-8">
            <Flag
              v-if="languageCountry(code)"
              :country="languageCountry(code)"
              class="rounded-sm"
              aria-hidden="true"
            />
            <span class="text-body-main font-medium text-n-slate-12">
              {{ nameOf(code) }}
            </span>
            <Label
              v-if="index === 0"
              :label="t('AI_AGENT.VOICE.LANGUAGES.MAIN')"
              color="teal"
              compact
            />
            <ActionMenu
              v-else
              class="ms-auto"
              :items="menuItems"
              :aria-label="
                t('AI_AGENT.TRAIN_LIST.MORE', { title: nameOf(code) })
              "
              @select="onMenu($event, code)"
            />
          </div>
          <div class="grid gap-3 md:grid-cols-2">
            <div v-if="regionOptions(code).length > 1">
              <FieldLabel
                :for="`region-${code}`"
                icon="i-lucide-map-pin"
                :label="t('AI_AGENT.VOICE.LANGUAGES.REGION')"
                :hint="t('AI_AGENT.VOICE.LANGUAGES.REGION_HINT')"
              />
              <MenuSelect
                :id="`region-${code}`"
                :model-value="settingOf(code).region"
                :name="`region-${code}`"
                block
                :options="regionOptions(code)"
                @update:model-value="setSetting(code, { region: $event })"
              />
            </div>
            <div v-if="index > 0">
              <FieldLabel
                :for="`voice-${code}`"
                icon="i-lucide-audio-lines"
                :label="t('AI_AGENT.NAV.VOICE')"
              />
              <MenuSelect
                :id="`voice-${code}`"
                :model-value="settingOf(code).voice"
                :name="`voice-${code}`"
                block
                :options="voiceOptions(code)"
                @update:model-value="setSetting(code, { voice: $event })"
              />
            </div>
          </div>
          <div v-if="index > 0">
            <FieldLabel
              :for="`greeting-${code}`"
              icon="i-lucide-quote"
              :label="t('AI_AGENT.VOICE.AGENT.GREETING')"
              :hint="t('AI_AGENT.VOICE.LANGUAGES.GREETING_HINT')"
            />
            <Input
              :id="`greeting-${code}`"
              :model-value="settingOf(code).greeting"
              :placeholder="t('AI_AGENT.VOICE.AUTOMATIC')"
              @update:model-value="setSetting(code, { greeting: $event })"
            />
          </div>
        </li>
      </ul>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-ear"
        :title="t('AI_AGENT.VOICE.LANGUAGES.VOCABULARY')"
      >
        <span
          v-tooltip.top="t('AI_AGENT.VOICE.LANGUAGES.VOCABULARY_HINT')"
          role="img"
          tabindex="0"
          :aria-label="t('AI_AGENT.VOICE.LANGUAGES.VOCABULARY_HINT')"
          class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
        />
      </SectionTitle>
      <TagInput
        v-model="draft.words"
        :placeholder="t('AI_AGENT.VOICE.LANGUAGES.VOCABULARY_PLACEHOLDER')"
        allow-create
        :show-dropdown="false"
        class="rounded-lg outline outline-1 outline-n-weak px-3 py-2"
      />
    </section>
  </div>
</template>
