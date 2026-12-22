<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocale } from 'shared/composables/useLocale';
import Button from 'dashboard/components-next/button/Button.vue';
import PublishDialog from './PublishDialog.vue';

const props = defineProps({
  // Page keys of the Train sections with changes that aren't live, such as 'guidance'.
  sections: { type: Array, default: () => [] },
  failingTests: { type: Number, default: 0 },
  isPublishing: { type: Boolean, default: false },
  // Set for a moment after a publish, to confirm it worked.
  justPublished: { type: Boolean, default: false },
  // The menu as a narrow rail: the button shows only its icon.
  compact: { type: Boolean, default: false },
});

const emit = defineEmits(['publish']);
const { t } = useI18n();
const { resolvedLocale } = useLocale();

const dialog = ref(null);
defineExpose({ open: () => dialog.value?.open() });
// The dialog stays open while publishing, so a failed publish keeps the note.
// It closes once the publish is done and nothing is left unpublished.
watch(
  () => props.isPublishing,
  (isPublishing, wasPublishing) => {
    if (wasPublishing && !isPublishing && !props.sections.length) {
      dialog.value?.close();
    }
  }
);

const sectionNames = computed(() => {
  const names = props.sections.map(key =>
    t(`AI_AGENT.NAV.${key.toUpperCase()}`)
  );
  return new Intl.ListFormat(resolvedLocale.value, {
    style: 'long',
    type: 'conjunction',
  }).format(names);
});
const unpublishedLabel = computed(() =>
  t('AI_AGENT.PUBLISH.UNPUBLISHED', { sections: sectionNames.value })
);
const buttonLabel = computed(() =>
  props.failingTests > 0
    ? t('AI_AGENT.PUBLISH.ANYWAY')
    : t('AI_AGENT.PUBLISH.ACTION')
);
</script>

<template>
  <p
    v-if="justPublished && !sections.length"
    role="status"
    class="flex items-center gap-1.5 px-2 m-0 text-label-small text-n-teal-11 animate-fade-in text-pretty"
  >
    <span
      class="i-lucide-circle-check size-3.5 shrink-0 animate-pop-in"
      aria-hidden="true"
    />
    <span :class="{ 'sr-only': compact }">
      {{ t('AI_AGENT.PUBLISH.LIVE') }}
    </span>
  </p>
  <div
    v-else-if="sections.length"
    class="flex flex-col gap-1.5 animate-fade-in"
  >
    <Button
      :label="compact ? undefined : buttonLabel"
      :aria-label="buttonLabel"
      :title="unpublishedLabel"
      :color="failingTests > 0 ? 'ruby' : 'teal'"
      :is-loading="isPublishing"
      icon="i-lucide-rocket"
      size="sm"
      class="w-full justify-center"
      @click="dialog.open()"
    />
    <p
      v-if="failingTests > 0 && !compact"
      class="px-1 m-0 text-label-small text-n-ruby-11 text-pretty"
    >
      {{ t('AI_AGENT.PUBLISH.FAILING', { count: failingTests }, failingTests) }}
    </p>
    <span class="sr-only">{{ unpublishedLabel }}</span>
    <PublishDialog
      ref="dialog"
      :is-publishing="isPublishing"
      @publish="emit('publish', $event)"
    />
  </div>
</template>
