<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import { useAccount } from 'dashboard/composables/useAccount';
import { useCaptain } from 'dashboard/composables/useCaptain';
import { useAlert } from 'dashboard/composables';
import { useFunctionGetter } from 'dashboard/composables/store';
import {
  TRANSLATION_PROVIDERS,
  translationProvider,
} from 'dashboard/helper/translationProvider';
import Switch from 'next/switch/Switch.vue';
import RadioCard from 'dashboard/components-next/radioCard/RadioCard.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';

const GOOGLE_LOGO = '/dashboard/images/integrations/google_translate.png';
const GOOGLE_LOGO_DARK =
  '/dashboard/images/integrations/google_translate-dark.png';

const { t } = useI18n();
const { captainTasksEnabled: magpieEnabled } = useCaptain();
const store = useStore();
const { currentAccount, updateAccount } = useAccount();
const googleIntegration = useFunctionGetter(
  'integrations/getIntegration',
  TRANSLATION_PROVIDERS.GOOGLE
);

const isAutoTranslateOn = ref(false);

const googleConnected = computed(() => !!googleIntegration.value.enabled);

const provider = computed(() =>
  translationProvider(currentAccount.value?.settings)
);
const isMagpieSelected = computed(
  () => magpieEnabled.value && provider.value === TRANSLATION_PROVIDERS.CAPTAIN
);
const isGoogleSelected = computed(
  () => googleConnected.value && provider.value === TRANSLATION_PROVIDERS.GOOGLE
);
const hasSelection = computed(
  () => isMagpieSelected.value || isGoogleSelected.value
);
const autoTranslateLockedReason = computed(() =>
  hasSelection.value
    ? ''
    : t('GENERAL_SETTINGS.FORM.TRANSLATION.AUTO_TRANSLATE.LOCKED')
);
watch(
  () =>
    !autoTranslateLockedReason.value &&
    currentAccount.value?.settings?.auto_translate === true,
  isOn => {
    isAutoTranslateOn.value = isOn;
  },
  { immediate: true }
);

onMounted(() => store.dispatch('integrations/get'));

const saveSettings = async settings => {
  try {
    await updateAccount(settings, { silent: true });
    useAlert(t('GENERAL_SETTINGS.FORM.TRANSLATION.API.SUCCESS'));
  } catch {
    useAlert(t('GENERAL_SETTINGS.FORM.TRANSLATION.API.ERROR'));
  }
};

const selectProvider = value => saveSettings({ translation_provider: value });
const toggleAutoTranslate = () =>
  saveSettings({
    auto_translate: isAutoTranslateOn.value,
    translation_provider: provider.value,
  });
</script>

<template>
  <div
    class="flex flex-col w-full outline-1 outline outline-n-container rounded-xl bg-n-solid-2 divide-y divide-n-weak"
  >
    <div class="flex flex-col gap-2 items-start px-5 py-4">
      <h3 class="text-heading-2 text-n-slate-12">
        {{ t('GENERAL_SETTINGS.FORM.TRANSLATION.TITLE') }}
      </h3>
      <p class="mb-0 text-body-para text-n-slate-11">
        {{ t('GENERAL_SETTINGS.FORM.TRANSLATION.NOTE') }}
      </p>
    </div>

    <div class="flex flex-col gap-4 px-5 py-4">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <RadioCard
          v-if="magpieEnabled"
          :id="TRANSLATION_PROVIDERS.CAPTAIN"
          name="translation-provider"
          class="h-full"
          :label="t('GENERAL_SETTINGS.FORM.TRANSLATION.MAGPIE.TITLE')"
          :description="t('GENERAL_SETTINGS.FORM.TRANSLATION.MAGPIE.NOTE')"
          :is-active="isMagpieSelected"
          @select="selectProvider"
        >
          <template #icon>
            <span
              class="flex flex-shrink-0 justify-center items-center rounded-lg size-12 bg-n-alpha-2"
            >
              <span class="i-lucide-sparkles size-6 text-n-slate-12" />
            </span>
          </template>
        </RadioCard>
        <div class="relative group">
          <RadioCard
            :id="TRANSLATION_PROVIDERS.GOOGLE"
            name="translation-provider"
            class="h-full"
            :label="t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.TITLE')"
            :description="t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.NOTE')"
            :is-active="isGoogleSelected"
            :disabled="!googleConnected"
            :disabled-label="
              t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.NOT_CONNECTED')
            "
            @select="selectProvider"
          >
            <template #icon>
              <span
                class="flex flex-shrink-0 justify-center items-center rounded-lg size-12 bg-n-alpha-2"
              >
                <img
                  :src="GOOGLE_LOGO"
                  class="object-contain size-6 dark:hidden"
                  alt=""
                />
                <img
                  :src="GOOGLE_LOGO_DARK"
                  class="hidden object-contain size-6 dark:block"
                  alt=""
                />
              </span>
            </template>
          </RadioCard>
          <div
            v-if="!googleConnected"
            class="hidden absolute inset-0 gap-3 justify-between items-center px-4 rounded-xl group-hover:flex group-focus-within:flex bg-n-solid-1 outline outline-1 outline-n-weak"
          >
            <span class="text-body-main text-n-slate-12">
              {{
                t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.NOT_CONNECTED_HINT')
              }}
            </span>
            <router-link
              :to="{ name: 'settings_integrations_google_translate' }"
              class="flex-shrink-0"
            >
              <NextButton
                sm
                faded
                slate
                trailing-icon
                icon="i-lucide-arrow-right"
                :label="t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.CONNECT')"
              />
            </router-link>
          </div>
        </div>
        <p
          v-if="isGoogleSelected"
          class="flex gap-1.5 items-center px-4 mb-0 md:col-start-2 text-label-small text-n-amber-11"
        >
          <span class="flex-shrink-0 i-lucide-triangle-alert size-3.5" />
          {{
            t('GENERAL_SETTINGS.FORM.TRANSLATION.GOOGLE.SHORT_MESSAGE_WARNING')
          }}
        </p>
      </div>

      <div
        class="flex gap-4 justify-between items-center p-3 w-full rounded-xl border border-n-weak bg-n-solid-1"
      >
        <div class="flex flex-col gap-0.5 min-w-0">
          <span class="text-body-main text-n-slate-12">
            {{ t('GENERAL_SETTINGS.FORM.TRANSLATION.AUTO_TRANSLATE.TITLE') }}
          </span>
          <span
            class="text-body-main"
            :class="
              autoTranslateLockedReason ? 'text-n-amber-11' : 'text-n-slate-11'
            "
          >
            {{
              autoTranslateLockedReason ||
              t('GENERAL_SETTINGS.FORM.TRANSLATION.AUTO_TRANSLATE.NOTE')
            }}
          </span>
        </div>
        <Switch
          v-model="isAutoTranslateOn"
          :disabled="!!autoTranslateLockedReason"
          @change="toggleAutoTranslate"
        />
      </div>
    </div>
  </div>
</template>
