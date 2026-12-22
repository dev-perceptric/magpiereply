<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { OP_COLORS } from '../constants/drafting';
import { itemName } from '../helpers/changeText';
import ChangeDiff from './ChangeDiff.vue';
import ChangeEditor from './ChangeEditor.vue';
import ChangeSources from './ChangeSources.vue';

const props = defineProps({
  change: { type: Object, required: true },
  names: { type: Object, default: () => ({}) },
  error: { type: String, default: '' },
  // The id of the draft being kept or dropped, or 'all'.
  saving: { type: [Number, String], default: null },
});
const emit = defineEmits(['keep', 'drop']);
const { t } = useI18n();

// The procedure editor is a page of its own, and name, tone and length are quick to
// pick on the Agent page, so those are kept first and changed there.
const NO_EDITOR = ['procedures', 'basics'];

const isPending = computed(() => props.change.status === 'pending');
const isSaving = computed(() => props.saving === props.change.id);
const canEdit = computed(
  () =>
    props.change.op !== 'remove' && !NO_EDITOR.includes(props.change.section)
);
const isEditing = ref(false);
const labelFor = action =>
  `${t(`AI_AGENT.REVIEW.${action}`)} ${itemName(props.change)}`.trim();
</script>

<template>
  <li
    class="flex flex-col gap-3 py-4"
    :class="{ 'opacity-60': !isPending }"
    :data-change="change.id"
    data-test="change"
  >
    <div class="flex flex-wrap items-center gap-2">
      <Label
        :label="t(`AI_AGENT.REVIEW.OPS.${change.op.toUpperCase()}`)"
        :color="OP_COLORS[change.op]"
        compact
      />
      <Label
        v-if="!isPending"
        :label="t(`AI_AGENT.REVIEW.STATUS.${change.status.toUpperCase()}`)"
        compact
      />
      <template v-for="conflict in change.conflicts" :key="conflict.item_id">
        <span class="flex flex-wrap items-center gap-2" data-test="conflict">
          <Label
            :label="t('AI_AGENT.REVIEW.CONFLICT', { title: conflict.title })"
            color="amber"
            compact
          >
            <template #icon>
              <span class="i-lucide-triangle-alert size-3" aria-hidden="true" />
            </template>
          </Label>
          <span class="text-label-small text-n-slate-11 text-pretty">
            {{ conflict.reason }}
          </span>
        </span>
      </template>
    </div>
    <ChangeDiff :change="change" :names="names" />
    <p
      v-if="change.reason"
      class="m-0 text-body-main text-n-slate-11 text-pretty"
    >
      {{ change.reason }}
    </p>
    <ChangeSources v-if="change.sources.length" :sources="change.sources" />
    <p
      v-if="error"
      role="alert"
      class="m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <!-- These drafts also show inside dialogs, which are forms: saving or pressing
    Escape here must act on the editor alone. -->
    <div
      v-if="isPending && isEditing"
      @submit.stop
      @keydown.esc.capture.prevent
    >
      <ChangeEditor
        :change="change"
        :is-saving="isSaving"
        @save="emit('keep', change, $event)"
        @close="isEditing = false"
      />
    </div>
    <div v-else-if="isPending" class="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="faded"
        color="teal"
        icon="i-lucide-check"
        :label="t('AI_AGENT.REVIEW.KEEP')"
        :aria-label="labelFor('KEEP')"
        :is-loading="isSaving"
        :disabled="saving !== null"
        @click="emit('keep', change)"
      />
      <Button
        v-if="canEdit"
        type="button"
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-pencil"
        :label="t('AI_AGENT.REVIEW.EDIT')"
        :aria-label="labelFor('EDIT')"
        :disabled="saving !== null"
        @click="isEditing = true"
      />
      <Button
        type="button"
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-x"
        :label="t('AI_AGENT.REVIEW.DROP')"
        :aria-label="labelFor('DROP')"
        :disabled="saving !== null"
        @click="emit('drop', change)"
      />
    </div>
  </li>
</template>
