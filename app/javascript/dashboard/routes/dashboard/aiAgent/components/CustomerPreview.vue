<script setup>
import { useI18n } from 'vue-i18n';
import ContactPicker from './ContactPicker.vue';
import SectionTitle from './SectionTitle.vue';
import SectionBranch from './SectionBranch.vue';

defineProps({
  contact: { type: Object, default: null },
  facts: { type: Array, default: () => [] },
  browserFields: { type: Array, default: () => [] },
  isLoading: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['update:contact']);
const { t } = useI18n();
</script>

<template>
  <section
    class="flex flex-col gap-3 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
  >
    <SectionTitle
      icon="i-lucide-user-round"
      :title="t('AI_AGENT.DATA.PREVIEW.TITLE')"
    />
    <SectionBranch>
      <div class="flex flex-col gap-1">
        <span class="text-label-small text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.DATA.PREVIEW.TESTING_AS') }}
        </span>
        <ContactPicker
          :model-value="contact"
          @update:model-value="emit('update:contact', $event)"
        />
      </div>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
      <p
        v-else-if="isLoading"
        class="mb-0 text-body-main text-n-slate-10 text-pretty"
      >
        {{ t('AI_AGENT.DATA.PREVIEW.LOADING') }}
      </p>
      <template v-else-if="contact">
        <dl
          v-if="facts.length"
          class="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-main text-pretty"
        >
          <template v-for="fact in facts" :key="fact.label">
            <dt class="text-n-slate-11">{{ fact.label }}</dt>
            <dd class="m-0 text-n-slate-12 break-words">{{ fact.value }}</dd>
          </template>
        </dl>
        <p v-else class="mb-0 text-body-main text-n-slate-10 text-pretty">
          {{ t('AI_AGENT.DATA.PREVIEW.NO_FACTS') }}
        </p>
      </template>
      <div v-if="browserFields.length" class="flex flex-col gap-2">
        <h3
          class="m-0 text-label-small font-medium text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.DATA.PREVIEW.BROWSER_FIELDS') }}
        </h3>
        <dl
          class="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-main text-pretty"
        >
          <template v-for="label in browserFields" :key="label">
            <dt class="text-n-slate-11">{{ label }}</dt>
            <dd class="m-0 text-n-slate-10">
              {{ t('AI_AGENT.DATA.PREVIEW.IN_REAL_CHATS') }}
            </dd>
          </template>
        </dl>
      </div>
    </SectionBranch>
  </section>
</template>
