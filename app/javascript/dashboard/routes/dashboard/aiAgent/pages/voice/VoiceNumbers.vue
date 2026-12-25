<script setup>
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import ActionMenu from '../../components/ActionMenu.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import InlineEditor from '../../components/InlineEditor.vue';
import MenuSelect from '../../components/MenuSelect.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import { useVoiceAgents } from '../../composables/useVoiceAgents';

const NEW = 'new';
const TWILIO = 'twilio';
const NO_AGENT = 0;
const REGIONS = ['us1', 'ie1', 'au1'];

const { t } = useI18n();
const { agents, numbers, load } = useVoiceAgents();

const reasonFor = failure =>
  failure?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');

const addItems = computed(() => [
  {
    label: t('AI_AGENT.VOICE.NUMBERS.US_NUMBER'),
    action: NEW,
    icon: 'i-lucide-plus',
  },
  {
    label: t('AI_AGENT.VOICE.NUMBERS.TWILIO_NUMBER'),
    action: TWILIO,
    icon: 'i-lucide-arrow-down-to-line',
  },
]);

const editor = ref(null);
const kind = ref('');
const form = ref({});
const error = ref('');
const isSaving = ref(false);
const openEditor = async picked => {
  kind.value = picked;
  error.value = '';
  form.value = {
    label: '',
    number: '',
    accountSid: '',
    keySid: '',
    keySecret: '',
    region: REGIONS[0],
  };
  await nextTick();
  editor.value?.open();
};
const close = () => {
  kind.value = '';
  form.value = {};
};

const twilioFields = computed(() => [
  {
    key: 'number',
    icon: 'i-lucide-phone',
    label: t('AI_AGENT.VOICE.TRANSFERS.NUMBER'),
    hint: t('AI_AGENT.VOICE.NUMBERS.NUMBER_HINT'),
    placeholder: '+14155550100',
  },
  {
    key: 'accountSid',
    icon: 'i-lucide-id-card',
    label: t('AI_AGENT.VOICE.NUMBERS.ACCOUNT_SID'),
    placeholder: 'AC…',
  },
  {
    key: 'keySid',
    icon: 'i-lucide-key-round',
    label: t('AI_AGENT.VOICE.NUMBERS.KEY_SID'),
    hint: t('AI_AGENT.VOICE.NUMBERS.KEY_HINT'),
    placeholder: 'SK…',
  },
  {
    key: 'keySecret',
    icon: 'i-lucide-lock',
    label: t('AI_AGENT.VOICE.NUMBERS.KEY_SECRET'),
    type: 'password',
  },
]);
const regionOptions = computed(() =>
  REGIONS.map(value => ({
    value,
    label: t(`AI_AGENT.VOICE.NUMBERS.REGIONS.${value.toUpperCase()}`),
  }))
);
const isComplete = computed(() =>
  Object.entries(form.value).every(
    ([key, value]) =>
      value.trim() || (kind.value === NEW && key !== 'label')
  )
);
const submit = async () => {
  if (!isComplete.value || isSaving.value) return;
  isSaving.value = true;
  error.value = '';
  try {
    if (kind.value === TWILIO) {
      await voiceAgentsAPI.addTwilioNumber(form.value);
    } else {
      await voiceAgentsAPI.addNumber(form.value.label);
    }
    await load();
    close();
  } catch (failure) {
    error.value = reasonFor(failure);
  } finally {
    isSaving.value = false;
  }
};

const agentOptions = computed(() => [
  { value: NO_AGENT, label: t('AI_AGENT.VOICE.NUMBERS.NO_AGENT') },
  ...agents.value.map(({ id, name }) => ({ value: id, label: name })),
]);
const busyId = ref(null);
const assign = async (number, agentId) => {
  busyId.value = number.id;
  try {
    await voiceAgentsAPI.assignNumber(number.id, agentId || null);
  } catch (failure) {
    useAlert(reasonFor(failure));
  } finally {
    await load();
    busyId.value = null;
  }
};

const releaseDialog = ref(null);
const releasing = ref(null);
const releaseItems = computed(() => [
  {
    label: t('AI_AGENT.VOICE.NUMBERS.RELEASE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
const askRelease = number => {
  releasing.value = number;
  releaseDialog.value?.open();
};
const release = async () => {
  busyId.value = releasing.value.id;
  try {
    await voiceAgentsAPI.releaseNumber(releasing.value.id);
    await load();
    releaseDialog.value?.close();
  } catch (failure) {
    useAlert(reasonFor(failure));
  } finally {
    busyId.value = null;
  }
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.PHONE_NUMBERS')" />
    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-hash"
        :title="t('AI_AGENT.VOICE.NUMBERS.TITLE')"
      >
        <ActionMenu
          class="ms-auto"
          :items="addItems"
          :label="t('AI_AGENT.VOICE.NEW')"
          icon="i-lucide-plus"
          :disabled="Boolean(kind)"
          @select="openEditor"
        />
      </SectionTitle>
      <InlineEditor
        v-if="kind"
        ref="editor"
        icon="i-lucide-phone"
        :title="
          kind === TWILIO
            ? t('AI_AGENT.VOICE.NUMBERS.TWILIO_NUMBER')
            : t('AI_AGENT.VOICE.NUMBERS.US_NUMBER')
        "
        @close="close"
      >
        <form
          id="number-form"
          class="flex flex-col gap-4"
          autocomplete="off"
          @submit.prevent="submit"
        >
          <div>
            <FieldLabel
              for="number-label"
              icon="i-lucide-tag"
              :label="t('AI_AGENT.VOICE.NUMBERS.LABEL')"
            />
            <Input
              id="number-label"
              v-model="form.label"
              :placeholder="t('AI_AGENT.VOICE.NUMBERS.LABEL_PLACEHOLDER')"
            />
          </div>
          <template v-if="kind === TWILIO">
            <div v-for="field in twilioFields" :key="field.key">
              <FieldLabel
                :for="`number-${field.key}`"
                :icon="field.icon"
                :label="field.label"
                :hint="field.hint"
              />
              <Input
                :id="`number-${field.key}`"
                v-model="form[field.key]"
                :type="field.type ?? 'text'"
                :placeholder="field.placeholder"
              />
            </div>
            <div>
              <FieldLabel
                for="number-region"
                icon="i-lucide-globe"
                :label="t('AI_AGENT.VOICE.NUMBERS.REGION')"
              />
              <MenuSelect
                id="number-region"
                v-model="form.region"
                name="region"
                :options="regionOptions"
              />
            </div>
          </template>
          <p
            v-if="error"
            role="alert"
            class="m-0 text-body-main text-n-ruby-11 text-pretty"
          >
            {{ error }}
          </p>
        </form>
        <template #footer>
          <div class="flex justify-end gap-2">
            <Button
              type="button"
              :label="t('AI_AGENT.VOICE.CANCEL')"
              variant="faded"
              color="slate"
              size="sm"
              @click="close"
            />
            <Button
              type="submit"
              form="number-form"
              :label="t('AI_AGENT.VOICE.NUMBERS.ADD')"
              color="teal"
              size="sm"
              :disabled="!isComplete"
              :is-loading="isSaving"
            />
          </div>
        </template>
      </InlineEditor>
      <ul
        v-if="numbers.length"
        class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
      >
        <li
          v-for="number in numbers"
          :key="number.id"
          class="flex flex-wrap items-center gap-3 py-2.5"
          data-test="number"
        >
          <span class="flex flex-col flex-1 min-w-40">
            <span
              class="text-body-main font-medium tabular-nums text-n-slate-12"
            >
              {{ number.number }}
            </span>
            <span class="text-label-small text-n-slate-10 truncate">
              {{ number.label }}
            </span>
          </span>
          <MenuSelect
            :key="`${number.id}-${busyId}`"
            :model-value="number.agent_id ?? NO_AGENT"
            :aria-label="
              t('AI_AGENT.VOICE.NUMBERS.AGENT_FOR', { number: number.number })
            "
            :options="agentOptions"
            :disabled="busyId === number.id"
            @change="assign(number, $event)"
          />
          <ActionMenu
            :items="releaseItems"
            :aria-label="
              t('AI_AGENT.TRAIN_LIST.MORE', { title: number.number })
            "
            @select="askRelease(number)"
          />
        </li>
      </ul>
      <p v-else-if="!kind" class="m-0 text-body-main text-n-slate-10">
        {{ t('AI_AGENT.VOICE.NUMBERS.EMPTY') }}
      </p>
    </section>
    <Dialog
      ref="releaseDialog"
      type="alert"
      :title="
        t('AI_AGENT.VOICE.NUMBERS.RELEASE_TITLE', { number: releasing?.number })
      "
      :description="
        releasing?.kind === TWILIO
          ? t('AI_AGENT.VOICE.NUMBERS.RELEASE_TWILIO')
          : t('AI_AGENT.VOICE.NUMBERS.RELEASE_BODY')
      "
      :confirm-button-label="t('AI_AGENT.VOICE.NUMBERS.RELEASE')"
      :is-loading="Boolean(releasing) && busyId === releasing.id"
      @confirm="release"
    />
  </div>
</template>
