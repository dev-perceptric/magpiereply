<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import InlineEditor from './InlineEditor.vue';
import FieldLabel from './FieldLabel.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import MenuSelect from './MenuSelect.vue';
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
  <InlineEditor
    ref="dialogRef"
    icon="i-lucide-list-checks"
    :title="
      initial
        ? t('AI_AGENT.ESCALATION.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.ESCALATION.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <div>
        <FieldLabel
          for="rule-name"
          icon="i-lucide-type"
          :label="t('AI_AGENT.ESCALATION.EDITOR.NAME')"
          :hint="t('AI_AGENT.ESCALATION.EDITOR.NAME_HINT')"
        />
        <Input
          id="rule-name"
          v-model="name"
          :aria-label="t('AI_AGENT.ESCALATION.EDITOR.NAME')"
          :maxlength="MAX_RULE_NAME"
        />
      </div>

      <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-filter"
            :label="t('AI_AGENT.ESCALATION.EDITOR.CONDITIONS')"
            :hint="t('AI_AGENT.ESCALATION.EDITOR.CONDITIONS_HINT')"
          />
        </legend>
        <template v-for="(condition, index) in conditions" :key="index">
          <span
            v-if="index > 0"
            class="text-label-small text-n-slate-11 uppercase text-pretty"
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
            icon="i-lucide-plus"
            :label="t('AI_AGENT.ESCALATION.EDITOR.ADD_CONDITION')"
            size="sm"
            variant="faded"
            :disabled="conditions.length >= MAX_CONDITIONS"
            @click="addCondition"
          />
        </div>
      </fieldset>

      <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-corner-down-right"
            :label="t('AI_AGENT.ESCALATION.EDITOR.THEN')"
            :hint="t('AI_AGENT.ESCALATION.EDITOR.THEN_HINT')"
          />
        </legend>
        <label
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <input v-model="kind" type="radio" value="hand_off" class="m-0" />
          <span
            class="size-4 i-lucide-user-round text-n-teal-11"
            aria-hidden="true"
          />
          {{ t('AI_AGENT.ESCALATION.EDITOR.HAND_OFF') }}
        </label>
        <div class="flex flex-wrap items-center gap-3 ms-6">
          <label
            class="flex items-center gap-2 text-body-main text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.ESCALATION.EDITOR.TEAM') }}
            <MenuSelect
              v-model="teamId"
              :options="teamOptions"
              :disabled="kind !== 'hand_off'"
              :aria-label="t('AI_AGENT.ESCALATION.EDITOR.TEAM')"
            />
          </label>
          <label
            class="flex items-center gap-2 text-body-main text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.ESCALATION.EDITOR.PRIORITY') }}
            <MenuSelect
              v-model="priority"
              :options="priorityOptions"
              :disabled="kind !== 'hand_off'"
              :aria-label="t('AI_AGENT.ESCALATION.EDITOR.PRIORITY')"
            />
          </label>
        </div>
        <label
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <input v-model="kind" type="radio" value="stay_silent" class="m-0" />
          <span
            class="size-4 i-lucide-volume-x text-n-teal-11"
            aria-hidden="true"
          />
          {{ t('AI_AGENT.ESCALATION.EDITOR.STAY_SILENT') }}
        </label>
      </fieldset>

      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.ESCALATION.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.ESCALATION.EDITOR.ON')"
          :hint="t('AI_AGENT.ESCALATION.EDITOR.ON_HINT')"
        />
      </div>
      <p
        v-if="reasonText"
        class="mb-0 text-label-small text-n-slate-11 text-pretty"
      >
        {{ reasonText }}
      </p>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
      <div class="flex justify-end gap-2">
        <Button
          type="button"
          variant="faded"
          color="slate"
          :label="t('DIALOG.BUTTONS.CANCEL')"
          @click="dialogRef?.close()"
        />
        <Button
          type="submit"
          color="teal"
          :label="t('AI_AGENT.ESCALATION.EDITOR.SAVE')"
          :disabled="!!reason || isSaving"
          :is-loading="isSaving"
        />
      </div>
    </form>
  </InlineEditor>
</template>
