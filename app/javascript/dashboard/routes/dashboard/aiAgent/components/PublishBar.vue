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
});

const emit = defineEmits(['publish']);
const { t } = useI18n();
const { resolvedLocale } = useLocale();

const dialog = ref(null);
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
</script>

<template>
  <div
    v-if="justPublished && !sections.length"
    role="status"
    class="flex items-center gap-2 px-4 py-2.5 mb-6 rounded-lg bg-n-teal-2 text-body-main text-n-teal-11 animate-fade-in"
  >
    <span
      class="i-lucide-circle-check size-4 shrink-0 animate-pop-in"
      aria-hidden="true"
    />
    {{ t('AI_AGENT.PUBLISH.LIVE') }}
  </div>
  <div
    v-else-if="sections.length"
    class="flex flex-wrap items-center gap-3 ps-4 pe-2 py-2 mb-6 rounded-lg bg-n-alpha-1 animate-fade-in"
  >
    <span
      class="size-2 shrink-0 rounded-full bg-n-amber-9"
      aria-hidden="true"
    />
    <p class="flex-1 min-w-48 mb-0 text-body-main text-n-slate-11">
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
      :color="failingTests > 0 ? 'ruby' : 'teal'"
      :is-loading="isPublishing"
      icon="i-lucide-rocket"
      size="sm"
      @click="dialog.open()"
    />
    <PublishDialog
      ref="dialog"
      :is-publishing="isPublishing"
      @publish="emit('publish', $event)"
    />
  </div>
</template>
