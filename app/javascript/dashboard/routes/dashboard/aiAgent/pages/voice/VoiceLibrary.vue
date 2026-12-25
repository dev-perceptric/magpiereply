<script setup>
import { computed, inject, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Flag from 'dashboard/components-next/flag/Flag.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import MenuSelect from '../../components/MenuSelect.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import VoiceItems from '../../components/voice/VoiceItems.vue';
import VoiceSlider from '../../components/voice/VoiceSlider.vue';
import { languageName, voiceCountry } from '../../constants/voice';

const PAGE_SIZE = 20;
const ALL = '';

const { t, locale } = useI18n();
const { draft, options } = inject('voiceAgent');

const voices = computed(() => options.value.voices);
const chosen = computed(() =>
  voices.value.find(voice => voice.id === draft.value.voice)
);

const search = ref('');
const language = ref(draft.value.languages[0]);
const gender = ref(ALL);
const limit = ref(PAGE_SIZE);

const languageOptions = computed(() => [
  { value: ALL, label: t('AI_AGENT.VOICE.LIBRARY.ALL_LANGUAGES') },
  ...options.value.languages
    .filter(code => voices.value.some(voice => voice.languages.includes(code)))
    .map(code => ({ value: code, label: languageName(code, locale.value) }))
    .sort((a, b) => a.label.localeCompare(b.label)),
]);
const genderOptions = computed(() => [
  { value: ALL, label: t('AI_AGENT.VOICE.LIBRARY.ALL_GENDERS') },
  ...['female', 'male', 'neutral'].map(value => ({
    value,
    label: t(`AI_AGENT.VOICE.LIBRARY.GENDERS.${value.toUpperCase()}`),
  })),
]);
const found = computed(() => {
  const needle = search.value.trim().toLowerCase();
  return voices.value.filter(
    voice =>
      (!language.value || voice.languages.includes(language.value)) &&
      (!gender.value || voice.gender === gender.value) &&
      (!needle ||
        [voice.name, voice.tagline, voice.accent, voice.description]
          .join(' ')
          .toLowerCase()
          .includes(needle))
  );
});
const shown = computed(() => found.value.slice(0, limit.value));
const detailOf = voice =>
  [
    voice.accent,
    voice.gender &&
      t(`AI_AGENT.VOICE.LIBRARY.GENDERS.${voice.gender.toUpperCase()}`),
    voice.tagline,
  ]
    .filter(Boolean)
    .join(' · ');

// One sample at a time.
const playing = ref('');
let audio = null;
const stop = () => {
  audio?.pause();
  playing.value = '';
};
const toggleSample = async voice => {
  const isSame = playing.value === voice.id;
  stop();
  if (isSame) return;
  playing.value = voice.id;
  audio = new Audio(voice.sample_url);
  audio.onended = stop;
  // A second click before the sample loads also ends up here, so only this sample's failure stops it.
  audio.play().catch(() => {
    if (playing.value === voice.id) stop();
  });
};
onBeforeUnmount(stop);

const emotionOptions = computed(() => [
  { value: '', label: t('AI_AGENT.VOICE.AUTOMATIC') },
  ...options.value.emotions.map(value => ({
    value,
    label: t(`AI_AGENT.VOICE.LIBRARY.EMOTIONS.${value.toUpperCase()}`),
  })),
]);
const times = value =>
  `${new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(value)}×`;

const pronunciationFields = computed(() => [
  {
    key: 'word',
    label: t('AI_AGENT.VOICE.LIBRARY.WORD'),
    icon: 'i-lucide-type',
    max: 100,
  },
  {
    key: 'say',
    label: t('AI_AGENT.VOICE.LIBRARY.SAY'),
    hint: t('AI_AGENT.VOICE.LIBRARY.SAY_HINT'),
    icon: 'i-lucide-volume-2',
    max: 200,
  },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.VOICE')" />

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-audio-lines"
        :title="chosen?.name ?? t('AI_AGENT.VOICE.LIBRARY.UNKNOWN')"
      />
      <div class="grid gap-x-6 gap-y-4 md:grid-cols-2">
        <VoiceSlider
          v-model="draft.speed"
          icon="i-lucide-gauge"
          :label="t('AI_AGENT.VOICE.LIBRARY.SPEED')"
          :range="options.limits.speed"
          :step="0.05"
          :format="times"
        />
        <VoiceSlider
          v-model="draft.volume"
          icon="i-lucide-volume-2"
          :label="t('AI_AGENT.VOICE.LIBRARY.VOLUME')"
          :range="options.limits.volume"
          :step="0.05"
          :format="times"
        />
        <div>
          <FieldLabel
            for="voice-emotion"
            icon="i-lucide-smile"
            :label="t('AI_AGENT.VOICE.LIBRARY.EMOTION')"
            :hint="t('AI_AGENT.VOICE.LIBRARY.EMOTION_HINT')"
          />
          <MenuSelect
            id="voice-emotion"
            v-model="draft.emotion"
            name="emotion"
            block
            tall
            :options="emotionOptions"
          />
        </div>
        <div>
          <FieldLabel
            for="voice-speech-model"
            icon="i-lucide-cpu"
            :label="t('AI_AGENT.VOICE.LIBRARY.SPEECH_MODEL')"
            :hint="t('AI_AGENT.VOICE.LIBRARY.SPEECH_MODEL_HINT')"
          />
          <Input
            id="voice-speech-model"
            v-model="draft.speech_model"
            :placeholder="t('AI_AGENT.VOICE.AUTOMATIC')"
          />
        </div>
      </div>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-library"
        :title="t('AI_AGENT.VOICE.LIBRARY.TITLE')"
      >
        <span class="text-label-small tabular-nums text-n-slate-10">
          {{ found.length }}
        </span>
      </SectionTitle>
      <div class="flex flex-wrap items-center gap-2">
        <Input
          v-model="search"
          type="search"
          size="sm"
          class="flex-1 min-w-48"
          :aria-label="t('AI_AGENT.VOICE.LIBRARY.SEARCH')"
          :placeholder="t('AI_AGENT.VOICE.LIBRARY.SEARCH')"
        />
        <MenuSelect
          v-model="language"
          :aria-label="t('AI_AGENT.VOICE.LIBRARY.LANGUAGE')"
          :options="languageOptions"
        />
        <MenuSelect
          v-model="gender"
          :aria-label="t('AI_AGENT.VOICE.LIBRARY.GENDER')"
          :options="genderOptions"
        />
      </div>
      <ul
        class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
      >
        <li
          v-for="voice in shown"
          :key="voice.id"
          class="flex items-center gap-3 py-2.5"
          data-test="voice"
        >
          <Button
            :icon="
              playing === voice.id ? 'i-lucide-square' : 'i-lucide-play'
            "
            variant="faded"
            color="slate"
            size="sm"
            :aria-label="
              t('AI_AGENT.VOICE.LIBRARY.PLAY', { name: voice.name })
            "
            @click="toggleSample(voice)"
          />
          <Flag
            v-if="voiceCountry(voice)"
            :country="voiceCountry(voice)"
            class="rounded-sm"
            aria-hidden="true"
          />
          <span class="flex flex-col flex-1 min-w-0">
            <span
              class="flex items-center gap-2 text-body-main font-medium text-n-slate-12"
            >
              <span class="truncate">{{ voice.name }}</span>
              <Label
                v-if="voice.recommended"
                :label="t('AI_AGENT.VOICE.LIBRARY.RECOMMENDED')"
                color="teal"
                compact
              />
            </span>
            <span
              class="text-label-small text-n-slate-10 truncate"
              :title="voice.description"
            >
              {{ detailOf(voice) }}
            </span>
          </span>
          <span
            v-if="voice.id === draft.voice"
            class="flex items-center gap-1.5 px-3 text-body-main text-n-teal-11"
          >
            <span class="i-lucide-check size-4" aria-hidden="true" />
            {{ t('AI_AGENT.VOICE.LIBRARY.SELECTED') }}
          </span>
          <Button
            v-else
            :label="t('AI_AGENT.VOICE.LIBRARY.SELECT')"
            :aria-label="`${t('AI_AGENT.VOICE.LIBRARY.SELECT')}: ${voice.name}`"
            variant="ghost"
            color="slate"
            size="sm"
            @click="draft.voice = voice.id"
          />
        </li>
      </ul>
      <Button
        v-if="found.length > shown.length"
        :label="t('AI_AGENT.VOICE.MORE')"
        variant="faded"
        color="slate"
        size="sm"
        class="self-center"
        @click="limit += PAGE_SIZE"
      />
    </section>

    <VoiceItems
      v-model="draft.pronunciations"
      icon="i-lucide-speech"
      :title="t('AI_AGENT.VOICE.LIBRARY.PRONUNCIATIONS')"
      :fields="pronunciationFields"
      detail-key="say"
      :max="options.max.pronunciations"
    />
  </div>
</template>
