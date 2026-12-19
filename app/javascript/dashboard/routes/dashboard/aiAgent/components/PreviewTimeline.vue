<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // What Magpie did for one answer, as the preview API returns it.
  turn: { type: Object, default: null },
});

const { t } = useI18n();

const attributes = computed(() => Object.entries(props.turn?.attributes ?? {}));
const guidance = computed(() => props.turn?.guidance ?? []);
const sources = computed(() => props.turn?.sources ?? []);
// The server's "Tagged: …" step repeats the attribute rows, and a matched rule's only step repeats the
// rule and hand-off rows, so each fact shows once.
const TAGGED_PREFIX = 'Tagged: ';
const steps = computed(() => {
  if (props.turn?.rule) return [];
  const all = props.turn?.steps ?? [];
  return attributes.value.length
    ? all.filter(step => !step.label.startsWith(TAGGED_PREFIX))
    : all;
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <p
      v-if="!turn"
      class="flex items-center gap-2 m-auto max-w-60 py-6 text-body-main text-n-slate-10"
    >
      <span
        class="i-lucide-sparkles size-4 shrink-0 text-n-slate-10"
        aria-hidden="true"
      />
      {{ t('AI_AGENT.PREVIEW.TIMELINE_EMPTY') }}
    </p>
    <ul v-else class="reset-base list-none flex flex-col gap-2">
      <li
        v-for="([name, value], index) in attributes"
        :key="`attribute-${index}`"
        data-attribute
        class="flex items-start gap-2 text-body-main text-n-slate-12"
      >
        <span
          class="i-lucide-tags size-4 mt-0.5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PREVIEW.ATTRIBUTE', { name, value }) }}
      </li>
      <li
        v-if="turn.rule"
        data-rule
        class="flex items-start gap-2 text-body-main text-n-slate-12"
      >
        <span
          class="i-lucide-arrow-up-right size-4 mt-0.5 shrink-0 text-n-amber-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PREVIEW.RULE', { name: turn.rule.name }) }}
      </li>
      <li
        v-for="(item, index) in guidance"
        :key="`guidance-${index}`"
        data-guidance
        class="flex items-start gap-2 text-body-main text-n-slate-12"
      >
        <span
          class="i-lucide-compass size-4 mt-0.5 shrink-0 text-n-blue-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PREVIEW.GUIDANCE', { title: item.title }) }}
      </li>
      <li
        v-if="sources.length"
        data-sources
        class="flex items-start gap-2 text-body-main text-n-slate-12"
      >
        <span
          class="i-lucide-book-open size-4 mt-0.5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        <div class="flex flex-col gap-1">
          {{
            t(
              'AI_AGENT.PREVIEW.SOURCES',
              { count: sources.length },
              sources.length
            )
          }}
          <ul class="reset-base list-none flex flex-col gap-0.5">
            <li
              v-for="(source, index) in sources"
              :key="`source-${index}`"
              class="text-label-small text-n-slate-11"
            >
              {{ source.title }}
            </li>
          </ul>
        </div>
      </li>
      <li
        v-for="(step, index) in steps"
        :key="`step-${index}`"
        data-step
        class="flex items-start gap-2 text-body-main text-n-slate-12"
      >
        <span
          class="i-lucide-check size-4 mt-0.5 shrink-0 text-n-teal-11"
          aria-hidden="true"
        />
        {{ step.label }}
      </li>
      <li
        v-if="turn.handoff"
        data-handoff
        class="flex items-start gap-2 text-body-main text-n-amber-11"
      >
        <span class="i-lucide-user size-4 mt-0.5 shrink-0" aria-hidden="true" />
        {{ t('AI_AGENT.PREVIEW.HANDOFF') }}
      </li>
    </ul>
  </div>
</template>
