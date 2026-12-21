<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Select from 'dashboard/components-next/select/Select.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { newId } from '../constants/ids';
import { conditionProblem } from '../constants/conditions';
import { MAX_CONDITIONS, MAX_RULE_NAME } from '../constants/limits';
import ConditionRow from './ConditionRow.vue';

const props = defineProps({
  // An existing rule, or null for a new one.
  initial: { type: Object, default: null },
  fields: { type: Object, required: true },
  teams: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});

const emit = defineEmits(['save', 'close']);

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const { t } = useI18n();

const blankCondition = () => ({ field: '', op: 'is', value: '' });
const dialogRef = ref(null);
const name = ref(props.initial?.name ?? '');
const enabled = ref(props.initial?.enabled ?? true);
const conditions = ref(
  (props.initial?.conditions ?? [blankCondition()]).map(c => ({ ...c }))
);
const kind = ref(props.initial?.action.kind ?? 'hand_off');
// A team that was deleted since the rule was saved falls back to any team.
const savedTeam = props.initial?.action.team_id;
const teamId = ref(props.teams.some(x => x.id === savedTeam) ? savedTeam : '');
const priority = ref(props.initial?.action.priority ?? '');

const teamOptions = computed(() => [
  { value: '', label: t('AI_AGENT.ESCALATION.EDITOR.ANY_TEAM') },
  ...props.teams.map(team => ({ value: team.id, label: team.name })),
]);
const priorityOptions = computed(() => [
  { value: '', label: t('AI_AGENT.ESCALATION.EDITOR.KEEP_PRIORITY') },
  ...PRIORITIES.map(value => ({
    value,
    label: t(`AI_AGENT.ESCALATION.PRIORITIES.${value.toUpperCase()}`),
  })),
]);

const setCondition = (index, next) => {
  conditions.value[index] = next;
};
const addCondition = () => conditions.value.push(blankCondition());
const removeCondition = index => conditions.value.splice(index, 1);

const reason = computed(() => {
  if (!name.value.trim()) return 'NAME';
  if (conditions.value.some(c => conditionProblem(c, props.fields))) {
    return 'CONDITION';
  }
  return '';
});
const reasonText = computed(() =>
  reason.value ? t(`AI_AGENT.ESCALATION.EDITOR.REASONS.${reason.value}`) : ''
);

// Any team and Keep as it is go out as null, which the agent accepts.
const action = () =>
  kind.value === 'stay_silent'
    ? { kind: 'stay_silent' }
    : {
        kind: 'hand_off',
        team_id: teamId.value === '' ? null : teamId.value,
        priority: priority.value === '' ? null : priority.value,
      };

const submit = () => {
  if (reason.value) return;
  emit('save', {
    id: props.initial?.id ?? newId(),
    name: name.value.trim(),
    enabled: enabled.value,
    conditions: conditions.value.map(({ field, op, value }) => ({
      field,
      op,
      value: value.trim(),
    })),
    action: action(),
  });
};

onMounted(() => dialogRef.value?.open());
</script>

<template>
  <Dialog
    ref="dialogRef"
    width="2xl"
    overflow-y-auto
    :title="
      initial
        ? t('AI_AGENT.ESCALATION.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.ESCALATION.EDITOR.NEW_TITLE')
    "
    :confirm-button-label="t('AI_AGENT.ESCALATION.EDITOR.SAVE')"
    :disable-confirm-button="!!reason"
    :is-loading="isSaving"
    @confirm="submit"
    @close="emit('close')"
  >
    <div class="flex flex-col gap-4">
      <Input
        v-model="name"
        :aria-label="t('AI_AGENT.ESCALATION.EDITOR.NAME')"
        :label="t('AI_AGENT.ESCALATION.EDITOR.NAME')"
        :maxlength="MAX_RULE_NAME"
      />

      <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
        <legend class="mb-1 p-0 text-heading-3 text-n-slate-12">
          {{ t('AI_AGENT.ESCALATION.EDITOR.CONDITIONS') }}
        </legend>
        <template v-for="(condition, index) in conditions" :key="index">
          <span
            v-if="index > 0"
            class="text-label-small text-n-slate-11 uppercase"
          >
            {{ t('AI_AGENT.ESCALATION.CONDITION.AND') }}
          </span>
          <ConditionRow
            :condition="condition"
            :fields="fields"
            :number="index + 1"
            :can-remove="conditions.length > 1"
            @change="setCondition(index, $event)"
            @remove="removeCondition(index)"
          />
        </template>
        <div>
          <Button
            color="teal"
            type="button"
            :label="t('AI_AGENT.ESCALATION.EDITOR.ADD_CONDITION')"
            size="sm"
            variant="faded"
            :disabled="conditions.length >= MAX_CONDITIONS"
            @click="addCondition"
          />
        </div>
      </fieldset>

      <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
        <legend class="mb-1 p-0 text-heading-3 text-n-slate-12">
          {{ t('AI_AGENT.ESCALATION.EDITOR.THEN') }}
        </legend>
        <label class="flex items-center gap-2 text-body-main text-n-slate-12">
          <input v-model="kind" type="radio" value="hand_off" class="m-0" />
          {{ t('AI_AGENT.ESCALATION.EDITOR.HAND_OFF') }}
        </label>
        <div class="flex flex-wrap items-center gap-3 ms-6">
          <label class="flex items-center gap-2 text-body-main text-n-slate-11">
            {{ t('AI_AGENT.ESCALATION.EDITOR.TEAM') }}
            <Select
              v-model="teamId"
              :options="teamOptions"
              :disabled="kind !== 'hand_off'"
              :aria-label="t('AI_AGENT.ESCALATION.EDITOR.TEAM')"
            />
          </label>
          <label class="flex items-center gap-2 text-body-main text-n-slate-11">
            {{ t('AI_AGENT.ESCALATION.EDITOR.PRIORITY') }}
            <Select
              v-model="priority"
              :options="priorityOptions"
              :disabled="kind !== 'hand_off'"
              :aria-label="t('AI_AGENT.ESCALATION.EDITOR.PRIORITY')"
            />
          </label>
        </div>
        <label class="flex items-center gap-2 text-body-main text-n-slate-12">
          <input v-model="kind" type="radio" value="stay_silent" class="m-0" />
          {{ t('AI_AGENT.ESCALATION.EDITOR.STAY_SILENT') }}
        </label>
      </fieldset>

      <label class="flex items-center gap-2 text-body-main text-n-slate-12">
        <Switch v-model="enabled" color="teal" />
        {{ t('AI_AGENT.ESCALATION.EDITOR.ON') }}
      </label>
      <p v-if="reasonText" class="mb-0 text-label-small text-n-slate-11">
        {{ reasonText }}
      </p>
      <p v-if="error" role="alert" class="mb-0 text-body-main text-n-ruby-11">
        {{ error }}
      </p>
    </div>
  </Dialog>
</template>
