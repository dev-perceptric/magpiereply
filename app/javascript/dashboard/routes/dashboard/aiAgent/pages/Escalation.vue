<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { newId } from '../constants/ids';
import { CHANNEL_NAMES } from '../constants/channels';
import { FIELD_CHANNEL, fieldKind } from '../constants/conditions';
import {
  MAX_ESCALATION_GUIDELINE,
  MAX_ESCALATION_GUIDELINES,
  MAX_RULES,
  COUNT_FROM_SHARE,
} from '../constants/limits';
import RuleEditor from '../components/RuleEditor.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ActionMenu from '../components/ActionMenu.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const { t } = useI18n();

const editItem = {
  label: t('AI_AGENT.ESCALATION.EDIT'),
  action: 'edit',
  icon: 'i-lucide-pencil',
};
const deleteItem = {
  label: t('AI_AGENT.ESCALATION.DELETE'),
  action: 'delete',
  icon: 'i-lucide-trash-2',
};
const guidelineMenu = [editItem, deleteItem];
const escalation = useTrainSection('escalation');
// Only read here: the choices a condition can use come from the draft attributes and customer data.
const attributes = useTrainSection('attributes');
const customerData = useTrainSection('customer_data');

const rules = computed(() => escalation.draft.value?.rules ?? []);
const guidance = computed(() => escalation.draft.value?.guidance ?? []);
const teams = computed(() => escalation.teams.value);

const fields = computed(() => {
  const items = (attributes.draft.value?.items ?? []).filter(a => a.enabled);
  const enabled = customerData.draft.value?.enabled ?? [];
  const labels = [
    ...customerData.fields.value,
    ...customerData.customFields.value,
  ];
  return {
    attributes: items.map(item => ({
      field: `attribute:${item.key}`,
      label: item.name,
      values: item.values.map(v => v.name),
    })),
    customer: labels
      .filter(row => enabled.includes(row.key))
      .map(row => ({ field: `customer:${row.key}`, label: row.label })),
  };
});
// Names for every field a rule can mention, even one switched off since, so a sentence never shows a key.
const labelFor = field => {
  if (field === FIELD_CHANNEL)
    return t('AI_AGENT.ESCALATION.CONDITION.CHANNEL');
  const known = [
    ...(attributes.draft.value?.items ?? []).map(a => [
      `attribute:${a.key}`,
      a.name,
    ]),
    ...[...customerData.fields.value, ...customerData.customFields.value].map(
      row => [`customer:${row.key}`, row.label]
    ),
  ];
  return known.find(([key]) => key === field)?.[1] ?? field;
};

const conditionText = ({ field, op, value }) => {
  const word = t(`AI_AGENT.ESCALATION.SENTENCE.OPS.${op.toUpperCase()}`);
  const shown =
    fieldKind(field) === 'channel' ? (CHANNEL_NAMES[value] ?? value) : value;
  return `${labelFor(field)} ${word} ${shown}`;
};
const actionText = ({ kind, team_id: teamId, priority }) => {
  if (kind === 'stay_silent') return t('AI_AGENT.ESCALATION.SENTENCE.STAY');
  const team = teams.value.find(x => x.id === teamId);
  let base = t('AI_AGENT.ESCALATION.SENTENCE.HAND_TO_ANY');
  if (teamId && team) {
    base = t('AI_AGENT.ESCALATION.SENTENCE.HAND_TO', { team: team.name });
  } else if (teamId) {
    base = t('AI_AGENT.ESCALATION.SENTENCE.HAND_TO_GONE');
  }
  if (!priority) return base;
  return t('AI_AGENT.ESCALATION.SENTENCE.AS', {
    action: base,
    priority: t(`AI_AGENT.ESCALATION.PRIORITIES.${priority.toUpperCase()}`),
  });
};
const sentence = rule =>
  t('AI_AGENT.ESCALATION.SENTENCE.WHEN', {
    conditions: rule.conditions
      .map(conditionText)
      .join(t('AI_AGENT.ESCALATION.SENTENCE.AND')),
    action: actionText(rule.action),
  });

const saveSection = change =>
  escalation.save({
    rules: rules.value,
    guidance: guidance.value,
    ...change,
  });
const saveRules = next => saveSection({ rules: next });
const saveGuidance = next => saveSection({ guidance: next });

// The editor: `editing` is { initial } while it is open; initial is null for a new rule.
const editing = ref(null);
// A rule being edited opens in place of its row; a new one opens above the list.
const editingRuleId = computed(() => editing.value?.initial?.id ?? null);
const editingNewRule = computed(
  () => Boolean(editing.value) && !editing.value.initial
);
const openEditor = initial => {
  escalation.discardError();
  editing.value = { initial };
};
const saveRule = async rule => {
  const exists = rules.value.some(r => r.id === rule.id);
  const next = exists
    ? rules.value.map(r => (r.id === rule.id ? rule : r))
    : [...rules.value, rule];
  if (await saveRules(next)) editing.value = null;
};
const toggleRule = (id, enabled) =>
  saveRules(rules.value.map(r => (r.id === id ? { ...r, enabled } : r)));
const move = (index, by) => {
  const next = [...rules.value];
  [next[index], next[index + by]] = [next[index + by], next[index]];
  return saveRules(next);
};

const deleteDialog = ref(null);
// What the delete dialog is about: { kind: 'rule' | 'guideline', id }.
const pendingDelete = ref(null);
const askDelete = (kind, id) => {
  escalation.discardError();
  pendingDelete.value = { kind, id };
  deleteDialog.value?.open();
};
const confirmDelete = async () => {
  const { kind, id } = pendingDelete.value;
  const saved =
    kind === 'rule'
      ? await saveRules(rules.value.filter(r => r.id !== id))
      : await saveGuidance(guidance.value.filter(g => g.id !== id));
  if (saved) deleteDialog.value?.close();
};
const deleteTitle = computed(() =>
  pendingDelete.value?.kind === 'guideline'
    ? t('AI_AGENT.ESCALATION.CONFIRM_DELETE_GUIDELINE')
    : t('AI_AGENT.ESCALATION.CONFIRM_DELETE_RULE')
);

// Guidance: a new line, and at most one existing line being edited in place.
const newText = ref('');
// The new guideline box stays folded behind a button until someone wants it.
const isAdding = ref(false);
const closeAdd = () => {
  newText.value = '';
  isAdding.value = false;
};
const editingId = ref(null);
const editText = ref('');
const fits = text => !!text.trim() && text.length <= MAX_ESCALATION_GUIDELINE;
const canAddGuideline = computed(
  () => fits(newText.value) && guidance.value.length < MAX_ESCALATION_GUIDELINES
);
const addGuideline = async () => {
  if (!canAddGuideline.value) return;
  const item = { id: newId(), text: newText.value.trim(), enabled: true };
  if (await saveGuidance([...guidance.value, item])) closeAdd();
};
const startEdit = item => {
  escalation.discardError();
  editingId.value = item.id;
  editText.value = item.text;
};
const saveEdit = async () => {
  if (!fits(editText.value)) return;
  const next = guidance.value.map(g =>
    g.id === editingId.value ? { ...g, text: editText.value.trim() } : g
  );
  if (await saveGuidance(next)) editingId.value = null;
};
const toggleGuideline = (id, enabled) =>
  saveGuidance(guidance.value.map(g => (g.id === id ? { ...g, enabled } : g)));

// Rules run in order, so their menu can also move them, where there's room to move.
const ruleMenu = index =>
  [
    editItem,
    index > 0 && {
      label: t('AI_AGENT.ESCALATION.MENU_MOVE_UP'),
      action: 'up',
      icon: 'i-lucide-arrow-up',
    },
    index < rules.value.length - 1 && {
      label: t('AI_AGENT.ESCALATION.MENU_MOVE_DOWN'),
      action: 'down',
      icon: 'i-lucide-arrow-down',
    },
    deleteItem,
  ].filter(Boolean);
const onRuleMenu = (rule, index, action) => {
  if (action === 'edit') openEditor(rule);
  else if (action === 'up') move(index, -1);
  else if (action === 'down') move(index, 1);
  else askDelete('rule', rule.id);
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.ESCALATION.TITLE')" />

    <section class="flex flex-col gap-3">
      <header class="flex items-start justify-between gap-3">
        <SectionTitle
          icon="i-lucide-list-checks"
          :title="t('AI_AGENT.ESCALATION.RULES_TITLE')"
        />
        <div class="flex items-center gap-3 shrink-0">
          <span
            v-if="rules.length >= MAX_RULES * COUNT_FROM_SHARE"
            class="text-body-main tabular-nums text-n-slate-11 text-pretty"
          >
            {{
              t('AI_AGENT.ESCALATION.COUNT', {
                count: rules.length,
                max: MAX_RULES,
              })
            }}
          </span>
          <Button
            icon="i-lucide-plus"
            variant="ghost"
            color="slate"
            :label="t('AI_AGENT.ESCALATION.NEW_RULE')"
            size="sm"
            :disabled="
              rules.length >= MAX_RULES ||
              !escalation.draft.value ||
              editingNewRule
            "
            @click="openEditor(null)"
          />
        </div>
      </header>
      <SectionBranch>
        <template v-if="escalation.draft.value">
          <RuleEditor
            v-if="editingNewRule"
            :initial="editing.initial"
            :fields="fields"
            :teams="teams"
            :error="escalation.error.value"
            :is-saving="escalation.saving.value"
            @save="saveRule"
            @close="editing = null"
          />
          <ul
            v-if="rules.length"
            class="reset-base list-none m-0 p-0 flex flex-col divide-y divide-n-weak"
          >
            <template v-for="(rule, index) in rules" :key="rule.id">
              <li v-if="rule.id === editingRuleId" class="py-3">
                <RuleEditor
                  :initial="editing.initial"
                  :fields="fields"
                  :teams="teams"
                  :error="escalation.error.value"
                  :is-saving="escalation.saving.value"
                  @save="saveRule"
                  @close="editing = null"
                />
              </li>
              <li v-else data-test="rule" class="flex items-center gap-3 py-3">
                <div class="flex flex-col flex-1 min-w-0">
                  <span
                    class="text-body-main font-medium text-n-slate-12 truncate"
                  >
                    {{ rule.name }}
                  </span>
                  <span class="text-label-small text-n-slate-11 text-pretty">
                    {{ sentence(rule) }}
                  </span>
                </div>
                <Switch
                  color="teal"
                  :model-value="rule.enabled"
                  :disabled="escalation.saving.value"
                  :aria-label="
                    t('AI_AGENT.ESCALATION.RULE_ON_LABEL', { name: rule.name })
                  "
                  @update:model-value="toggleRule(rule.id, $event)"
                />
                <ActionMenu
                  :items="ruleMenu(index)"
                  :aria-label="
                    t('AI_AGENT.ESCALATION.MORE', { title: rule.name })
                  "
                  @select="onRuleMenu(rule, index, $event)"
                />
              </li>
            </template>
          </ul>
          <p
            v-else-if="!editingNewRule"
            class="mb-0 text-body-main text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.ESCALATION.RULES_EMPTY') }}
          </p>
        </template>
      </SectionBranch>
    </section>

    <section v-if="escalation.draft.value" class="flex flex-col gap-3">
      <header class="flex items-start justify-between gap-3">
        <SectionTitle
          icon="i-lucide-scroll-text"
          :title="t('AI_AGENT.ESCALATION.GUIDANCE_TITLE')"
        />
        <div class="flex items-center gap-3 shrink-0">
          <span
            v-if="
              guidance.length >= MAX_ESCALATION_GUIDELINES * COUNT_FROM_SHARE
            "
            class="text-body-main tabular-nums text-n-slate-11 text-pretty"
          >
            {{
              t('AI_AGENT.ESCALATION.COUNT', {
                count: guidance.length,
                max: MAX_ESCALATION_GUIDELINES,
              })
            }}
          </span>
          <Button
            icon="i-lucide-plus"
            variant="ghost"
            color="slate"
            :label="t('AI_AGENT.ESCALATION.GUIDANCE_NEW')"
            size="sm"
            :disabled="isAdding || guidance.length >= MAX_ESCALATION_GUIDELINES"
            @click="isAdding = true"
          />
        </div>
      </header>
      <SectionBranch>
        <ul
          v-if="guidance.length"
          class="reset-base list-none m-0 p-0 flex flex-col divide-y divide-n-weak"
        >
          <li
            v-for="item in guidance"
            :key="item.id"
            class="flex gap-3 py-3"
            :class="editingId === item.id ? 'items-start' : 'items-center'"
          >
            <div
              v-if="editingId === item.id"
              class="flex flex-col flex-1 gap-2"
            >
              <TextArea
                v-model="editText"
                auto-height
                show-character-count
                :label="t('AI_AGENT.ESCALATION.GUIDANCE_EDIT')"
                :max-length="MAX_ESCALATION_GUIDELINE"
              />
              <div class="flex gap-2">
                <Button
                  color="teal"
                  :label="t('AI_AGENT.ESCALATION.GUIDANCE_SAVE')"
                  size="sm"
                  :disabled="!fits(editText) || escalation.saving.value"
                  @click="saveEdit"
                />
                <Button
                  :label="t('AI_AGENT.ESCALATION.GUIDANCE_CANCEL')"
                  size="sm"
                  variant="ghost"
                  color="slate"
                  @click="editingId = null"
                />
              </div>
            </div>
            <template v-else>
              <p
                class="flex-1 min-w-0 mb-0 text-body-main text-n-slate-12 whitespace-pre-line break-words text-pretty"
              >
                {{ item.text }}
              </p>
              <Switch
                color="teal"
                :model-value="item.enabled"
                :disabled="escalation.saving.value"
                :aria-label="
                  t('AI_AGENT.ESCALATION.GUIDANCE_ON_LABEL', {
                    text: item.text,
                  })
                "
                @update:model-value="toggleGuideline(item.id, $event)"
              />
              <ActionMenu
                :items="guidelineMenu"
                :aria-label="
                  t('AI_AGENT.ESCALATION.MORE', { title: item.text })
                "
                @select="
                  $event === 'edit'
                    ? startEdit(item)
                    : askDelete('guideline', item.id)
                "
              />
            </template>
          </li>
        </ul>
        <p
          v-else-if="!isAdding"
          class="mb-0 text-body-main text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.ESCALATION.GUIDANCE_EMPTY') }}
        </p>
        <div v-if="isAdding" class="flex flex-col gap-2">
          <TextArea
            v-model="newText"
            auto-height
            show-character-count
            :label="t('AI_AGENT.ESCALATION.GUIDANCE_NEW')"
            :max-length="MAX_ESCALATION_GUIDELINE"
          />
          <div class="flex gap-2">
            <Button
              color="teal"
              :label="t('AI_AGENT.ESCALATION.GUIDANCE_ADD')"
              size="sm"
              :disabled="!canAddGuideline || escalation.saving.value"
              @click="addGuideline"
            />
            <Button
              :label="t('AI_AGENT.ESCALATION.GUIDANCE_CANCEL')"
              size="sm"
              variant="ghost"
              color="slate"
              @click="closeAdd"
            />
          </div>
        </div>
      </SectionBranch>
    </section>

    <p
      v-if="escalation.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ escalation.error.value }}
    </p>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="deleteTitle"
      :confirm-button-label="t('AI_AGENT.ESCALATION.DELETE')"
      :is-loading="escalation.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <p
        v-if="escalation.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ escalation.error.value }}
      </p>
    </Dialog>
  </div>
</template>
