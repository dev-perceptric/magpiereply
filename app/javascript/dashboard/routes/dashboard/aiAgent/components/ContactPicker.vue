<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ContactsAPI from 'dashboard/api/contacts';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';

const props = defineProps({
  modelValue: { type: Object, default: null },
});
const emit = defineEmits(['update:modelValue']);
const SEARCH_DELAY_MS = 300;
const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 8;

const { t } = useI18n();

const query = ref(props.modelValue?.name ?? '');
const results = ref([]);
const searched = ref(false);

let timer = null;
let latest = 0;

const reset = () => {
  clearTimeout(timer);
  latest += 1;
  results.value = [];
  searched.value = false;
};

const search = async text => {
  latest += 1;
  const mine = latest;
  try {
    const { data } = await ContactsAPI.search(text);
    if (mine !== latest) return;
    results.value = (data.payload ?? []).slice(0, MAX_RESULTS);
  } catch {
    if (mine !== latest) return;
    results.value = [];
  }
  searched.value = true;
};

const onInput = text => {
  query.value = text;
  reset();
  const trimmed = text.trim();
  if (trimmed.length < MIN_QUERY_LENGTH) return;
  timer = setTimeout(() => search(trimmed), SEARCH_DELAY_MS);
};

const pick = contact => {
  reset();
  query.value = contact.name;
  emit('update:modelValue', {
    id: contact.id,
    name: contact.name,
    email: contact.email,
  });
};

const clear = () => {
  reset();
  query.value = '';
  emit('update:modelValue', null);
};

watch(
  () => props.modelValue,
  value => {
    if (value) query.value = value.name;
  }
);
onBeforeUnmount(reset);
</script>

<template>
  <div class="relative flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <Input
        class="flex-1"
        :model-value="query"
        :placeholder="t('AI_AGENT.DATA.PICKER.PLACEHOLDER')"
        @update:model-value="onInput"
      />
      <Button
        v-if="modelValue"
        :label="t('AI_AGENT.DATA.PICKER.CLEAR')"
        size="sm"
        variant="ghost"
        color="slate"
        @click="clear"
      />
    </div>
    <ul
      v-if="results.length"
      class="reset-base list-none m-0 p-1 flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
    >
      <li v-for="contact in results" :key="contact.id">
        <button
          type="button"
          class="flex flex-col w-full px-3 py-2 text-start rounded-lg border-0 bg-transparent hover:bg-n-alpha-2"
          @click="pick(contact)"
        >
          <span class="text-body-main text-n-slate-12 truncate">
            {{ contact.name }}
          </span>
          <span
            v-if="contact.email"
            class="text-label-small text-n-slate-11 truncate"
          >
            {{ contact.email }}
          </span>
        </button>
      </li>
    </ul>
    <p
      v-else-if="searched"
      class="mb-0 text-body-main text-n-slate-10 text-pretty"
    >
      {{ t('AI_AGENT.DATA.PICKER.NO_RESULTS') }}
    </p>
  </div>
</template>
