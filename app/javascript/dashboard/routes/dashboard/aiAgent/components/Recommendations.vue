<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  gaps: { type: Array, required: true },
});

const emit = defineEmits(['add', 'dismiss']);

const VISIBLE = 5;

const { t } = useI18n();

const showAll = ref(false);
const shown = computed(() =>
  showAll.value ? props.gaps : props.gaps.slice(0, VISIBLE)
);
</script>

<template>
  <section class="flex flex-col gap-3">
    <header class="flex flex-col gap-0.5">
      <h2 class="text-heading-2 text-n-slate-12">
        {{
          t('AI_AGENT.CONTENT.RECOMMENDATIONS.TITLE', { count: gaps.length })
        }}
      </h2>
      <p class="mb-0 text-body-main text-n-slate-11">
        {{ t('AI_AGENT.CONTENT.RECOMMENDATIONS.DESCRIPTION') }}
      </p>
    </header>
    <ul
      class="reset-base list-none m-0 p-0 flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 divide-y divide-n-weak"
    >
      <li
        v-for="gap in shown"
        :key="gap.id"
        class="flex items-center gap-3 px-4 py-3"
      >
        <div class="flex flex-col flex-1 min-w-0 gap-0.5">
          <span class="text-body-main font-medium text-n-slate-12">
            {{ gap.question }}
          </span>
          <span class="text-body-main text-n-slate-11 line-clamp-2">
            {{ gap.answer || t('AI_AGENT.CONTENT.RECOMMENDATIONS.NO_REPLY') }}
          </span>
        </div>
        <Button
          color="teal"
          :label="t('AI_AGENT.CONTENT.RECOMMENDATIONS.ADD')"
          size="sm"
          variant="faded"
          @click="emit('add', gap)"
        />
        <Button
          :label="t('AI_AGENT.CONTENT.RECOMMENDATIONS.DISMISS')"
          size="sm"
          variant="ghost"
          color="slate"
          @click="emit('dismiss', gap)"
        />
      </li>
    </ul>
    <div v-if="!showAll && gaps.length > VISIBLE">
      <Button
        :label="t('AI_AGENT.CONTENT.RECOMMENDATIONS.SHOW_ALL')"
        size="sm"
        variant="ghost"
        color="slate"
        @click="showAll = true"
      />
    </div>
  </section>
</template>
