<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocale } from 'shared/composables/useLocale';
import Button from 'dashboard/components-next/button/Button.vue';
import PublishDialog from './PublishDialog.vue';

const props = defineProps({
  // Page keys of the Train sections with changes that aren't live, such as 'guidance'.
  sections: { type: Array, default: () => [] },
  failingTests: { type: Number, default: 0 },
  isPublishing: { type: Boolean, default: false },
});

const emit = defineEmits(['publish']);
const { t } = useI18n();
const { resolvedLocale } = useLocale();

const dialog = ref(null);
const publish = note => {
  dialog.value.close();
  emit('publish', note);
};

const sectionNames = computed(() => {
  const names = props.sections.map(key =>
    t(`AI_AGENT.NAV.${key.toUpperCase()}`)
  );
  return new Intl.ListFormat(resolvedLocale.value, {
    style: 'long',
    type: 'conjunction',
  }).format(names);
});
</script>

<template>
  <div
    v-if="sections.length"
    class="flex flex-wrap items-center gap-3 px-4 py-2.5 mb-6 rounded-md bg-n-blue-2 outline outline-1 outline-n-blue-6"
  >
    <span
      class="i-lucide-pencil-line size-4 text-n-blue-11"
      aria-hidden="true"
    />
    <p class="flex-1 min-w-48 text-body-main text-n-slate-12">
      {{ t('AI_AGENT.PUBLISH.UNPUBLISHED', { sections: sectionNames }) }}
      <span v-if="failingTests > 0" class="text-n-ruby-11">
        {{
          t('AI_AGENT.PUBLISH.FAILING', { count: failingTests }, failingTests)
        }}
      </span>
    </p>
    <Button
      :label="
        failingTests > 0
          ? t('AI_AGENT.PUBLISH.ANYWAY')
          : t('AI_AGENT.PUBLISH.ACTION')
      "
      :color="failingTests > 0 ? 'ruby' : 'blue'"
      :is-loading="isPublishing"
      icon="i-lucide-rocket"
      size="sm"
      @click="dialog.open()"
    />
    <PublishDialog ref="dialog" @publish="publish" />
  </div>
</template>
