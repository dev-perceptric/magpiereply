<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Checkbox from 'dashboard/components-next/checkbox/Checkbox.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import {
  PICK_SETTING,
  isSignInMessage,
  rememberImportSignIn,
} from '../constants/imports';

const props = defineProps({
  kind: { type: String, required: true },
  // The row being changed: its picks, or its lost sign-in. Null when adding.
  source: { type: Object, default: null },
});
const emit = defineEmits(['saved', 'close']);
const { t } = useI18n();

// address: Zendesk. shop and signin: waiting for the provider's sign-in. pick: Notion and Confluence.
// ready: signed in, nothing to choose.
const step = ref('loading');
const dialog = ref(null);
const address = ref('');
const shop = ref('');
const choices = ref([]);
const picked = ref([]);
const error = ref('');
const isBusy = ref(false);

const name = computed(() =>
  t(`AI_AGENT.CONTENT.IMPORT.${props.kind.toUpperCase()}.TITLE`)
);
const pickSetting = computed(() => PICK_SETTING[props.kind]);
const pickKey = computed(() =>
  props.kind === 'notion' ? 'pageIds' : 'spaceKeys'
);
const signInStep = computed(() =>
  props.kind === 'shopify' ? 'shop' : 'signin'
);

const errorMessage = e =>
  e?.response?.data?.error || t('AI_AGENT.CONTENT.ERROR');

const groups = computed(() => {
  const byParent = new Map();
  choices.value.forEach(choice => {
    const key = choice.parent || '';
    byParent.set(key, [...(byParent.get(key) || []), choice]);
  });
  return [...byParent].map(([parent, items]) => ({ parent, items }));
});

const loadChoices = async () => {
  try {
    const { data } = await aiAgentAPI.importChoices(props.kind);
    choices.value = data.choices;
    // Picks the sign-in can no longer see are dropped.
    const saved = props.source?.settings?.[pickKey.value] || [];
    picked.value = saved.filter(id => choices.value.some(c => c.id === id));
    step.value = 'pick';
  } catch (e) {
    if (e?.response?.status === 409) {
      step.value = 'signin';
      return;
    }
    error.value = errorMessage(e);
    step.value = 'pick';
  }
};

const chooseFirstStep = async () => {
  if (props.kind === 'zendesk') {
    step.value = 'address';
  } else if (props.source && !pickSetting.value) {
    // A lost sign-in: the row only needs the team to sign in again.
    step.value = signInStep.value;
  } else if (pickSetting.value) {
    await loadChoices();
  } else if (props.kind === 'shopify') {
    // Shopify shows on the Data page's app list, so the dialog can tell whether it is connected.
    try {
      const { data } = await aiAgentAPI.apps();
      const shopify = data.apps.find(app => app.provider === 'shopify');
      step.value = shopify?.status === 'connected' ? 'ready' : 'shop';
    } catch (e) {
      error.value = errorMessage(e);
      step.value = 'shop';
    }
  } else {
    // Intercom can't be asked, so the import is tried and falls back to sign-in.
    step.value = 'ready';
  }
};

const togglePick = (id, checked) => {
  picked.value = checked
    ? [...picked.value, id]
    : picked.value.filter(item => item !== id);
};

const signIn = async () => {
  const details =
    props.kind === 'shopify' ? { shop: shop.value.trim() } : undefined;
  const { data } = await aiAgentAPI.connectApp(
    props.kind === 'confluence' ? 'atlassian' : props.kind,
    details
  );
  rememberImportSignIn(props.kind);
  window.location.assign(data.authorize_url);
};

const save = async () => {
  if (props.source) {
    await aiAgentAPI.setImportSettings(props.source.id, {
      [pickSetting.value]: picked.value,
    });
    return;
  }
  const settings = pickSetting.value
    ? { [pickSetting.value]: picked.value }
    : undefined;
  await aiAgentAPI.addImport({
    kind: props.kind,
    url: props.kind === 'zendesk' ? address.value.trim() : undefined,
    settings,
  });
};

const confirm = async () => {
  isBusy.value = true;
  error.value = '';
  try {
    if (step.value === 'signin' || step.value === 'shop') {
      await signIn();
      return;
    }
    await save();
    emit('saved');
    dialog.value?.close();
  } catch (e) {
    const message = errorMessage(e);
    if (e?.response?.status === 422 && isSignInMessage(message)) {
      step.value = signInStep.value;
    } else {
      error.value = message;
    }
  } finally {
    isBusy.value = false;
  }
};

const confirmLabel = computed(() => {
  if (step.value === 'signin') {
    return t('AI_AGENT.CONTENT.IMPORT.SIGN_IN', { name: name.value });
  }
  if (step.value === 'shop') return t('AI_AGENT_SETTINGS.APPS.CONTINUE');
  return t('AI_AGENT.CONTENT.IMPORT.IMPORT');
});

const cannotConfirm = computed(() => {
  if (step.value === 'loading') return true;
  if (step.value === 'address') return !address.value.trim();
  if (step.value === 'shop') return !shop.value.trim();
  if (step.value === 'pick') return !picked.value.length;
  return false;
});

const title = computed(() =>
  props.source && pickSetting.value
    ? t('AI_AGENT.CONTENT.IMPORT.EDIT_PICKS')
    : t('AI_AGENT.CONTENT.IMPORT.DIALOG_TITLE', { name: name.value })
);

const description = computed(() =>
  t(`AI_AGENT.CONTENT.IMPORT.${props.kind.toUpperCase()}.BODY`)
);

const pickHint = computed(() =>
  t(
    props.kind === 'notion'
      ? 'AI_AGENT.CONTENT.IMPORT.PICK_PAGES'
      : 'AI_AGENT.CONTENT.IMPORT.PICK_SPACES'
  )
);

onMounted(async () => {
  dialog.value?.open();
  await chooseFirstStep();
});
</script>

<template>
  <Dialog
    ref="dialog"
    :title="title"
    :description="description"
    :confirm-button-label="confirmLabel"
    :disable-confirm-button="cannotConfirm"
    :is-loading="isBusy"
    overflow-y-auto
    @confirm="confirm"
    @close="emit('close')"
  >
    <div class="flex flex-col gap-3">
      <Input
        v-if="step === 'address'"
        v-model="address"
        type="url"
        :label="t('AI_AGENT.CONTENT.IMPORT.ZENDESK.LABEL')"
        :placeholder="t('AI_AGENT.CONTENT.IMPORT.ZENDESK.PLACEHOLDER')"
      />
      <Input
        v-else-if="step === 'shop'"
        v-model="shop"
        :label="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE')"
        :placeholder="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE_PLACEHOLDER')"
      />
      <p
        v-else-if="step === 'loading'"
        class="mb-0 text-body-main text-n-slate-11 text-pretty"
      >
        {{ t('AI_AGENT.CONTENT.IMPORT.LOADING') }}
      </p>
      <template v-else-if="step === 'pick'">
        <p class="mb-0 text-body-main text-n-slate-11 text-pretty">
          {{ pickHint }}
        </p>
        <p
          v-if="!choices.length && !error"
          class="mb-0 text-body-main text-n-slate-10 text-pretty"
        >
          {{ t('AI_AGENT.CONTENT.IMPORT.NO_CHOICES') }}
        </p>
        <div class="flex flex-col gap-3 overflow-y-auto max-h-72">
          <div
            v-for="group in groups"
            :key="group.parent"
            class="flex flex-col gap-2"
          >
            <span
              v-if="group.parent"
              class="text-label-small text-n-slate-11 text-pretty"
            >
              {{ group.parent }}
            </span>
            <ul class="reset-base list-none flex flex-col gap-2">
              <li v-for="choice in group.items" :key="choice.id">
                <label class="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    :model-value="picked.includes(choice.id)"
                    @update:model-value="togglePick(choice.id, $event)"
                  />
                  <span
                    class="text-body-main text-n-slate-12 break-all text-pretty"
                  >
                    {{ choice.title }}
                  </span>
                </label>
              </li>
            </ul>
          </div>
        </div>
      </template>
      <p v-if="error" class="mb-0 text-body-main text-n-ruby-11 text-pretty">
        {{ error }}
      </p>
    </div>
  </Dialog>
</template>
