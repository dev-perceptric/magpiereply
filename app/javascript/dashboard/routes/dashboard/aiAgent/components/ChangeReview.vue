<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { AI_SECTIONS, SECTION_ROUTES } from '../constants/drafting';
import { useItemNames } from '../composables/useItemNames';
import { navEntryFor } from '../constants/navigation';
import ChangeRow from './ChangeRow.vue';
import SectionBranch from './SectionBranch.vue';
import SectionTitle from './SectionTitle.vue';

// AI drafts grouped by the page they belong to, each one kept, edited or dropped by a person.
const props = defineProps({
  changes: { type: Array, required: true },
  // Inside a dialog, where there's no page header to hold Keep all and Drop all.
  compact: { type: Boolean, default: false },
  // Why a draft couldn't be kept or dropped, by its id.
  changeErrors: { type: Object, default: () => ({}) },
  // The id of the draft being kept or dropped, or 'all'.
  saving: { type: [Number, String], default: null },
});
const emit = defineEmits(['keep', 'drop', 'keepAll', 'dropAll']);
const { t } = useI18n();
const names = useItemNames(() => props.changes);

const hasPending = computed(() =>
  props.changes.some(change => change.status === 'pending')
);

// Name and tone sit on the same page as the persona, so they share its group.
const groups = computed(() => {
  const ordered = AI_SECTIONS.flatMap(section =>
    props.changes.filter(change => change.section === section)
  );
  const pages = [
    ...new Set(ordered.map(change => SECTION_ROUTES[change.section])),
  ];
  return pages.map(page => ({
    page,
    entry: navEntryFor(page),
    changes: ordered.filter(change => SECTION_ROUTES[change.section] === page),
  }));
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <section
      v-for="group in groups"
      :key="group.page"
      class="flex flex-col gap-1"
    >
      <SectionTitle
        :icon="group.entry.icon"
        :title="t(`AI_AGENT.NAV.${group.entry.key}`)"
      />
      <SectionBranch>
        <ul class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak">
          <ChangeRow
            v-for="change in group.changes"
            :key="change.id"
            :change="change"
            :names="names"
            :error="changeErrors[change.id]"
            :saving="saving"
            @keep="(...kept) => emit('keep', ...kept)"
            @drop="emit('drop', $event)"
          />
        </ul>
      </SectionBranch>
    </section>
    <div v-if="compact && hasPending" class="flex justify-end gap-2">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-x"
        :label="t('AI_AGENT.REVIEW.DROP_ALL')"
        :disabled="saving !== null"
        @click="emit('dropAll')"
      />
      <Button
        type="button"
        size="sm"
        color="teal"
        icon="i-lucide-check"
        :label="t('AI_AGENT.REVIEW.KEEP_ALL')"
        :is-loading="saving === 'all'"
        :disabled="saving !== null"
        @click="emit('keepAll')"
      />
    </div>
  </div>
</template>
