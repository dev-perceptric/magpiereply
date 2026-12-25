<script setup>
import { inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import SectionTitle from '../../components/SectionTitle.vue';

// Sign-ins to apps are shared with the chat agent. Here a voice agent gets to use them.
const { t } = useI18n();
const router = useRouter();
const { draft, options } = inject('voiceAgent');
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.CONNECTORS')" />
    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-shield-check"
        :title="t('AI_AGENT.VOICE.CONNECTORS.ACCESS')"
      />
      <div class="flex items-center gap-2">
        <FieldLabel
          class="flex-1 !mb-0"
          icon="i-lucide-mail-check"
          :label="t('AI_AGENT.VOICE.CONNECTORS.VERIFIED')"
          :hint="t('AI_AGENT.VOICE.CONNECTORS.VERIFIED_HINT')"
        />
        <Switch
          v-model="draft.account_access"
          color="teal"
          :aria-label="t('AI_AGENT.VOICE.CONNECTORS.VERIFIED')"
        />
      </div>
    </section>
    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-search"
        :title="t('AI_AGENT.VOICE.CONNECTORS.LOOKUPS')"
      >
        <Button
          :label="t('AI_AGENT.VOICE.CONNECTORS.MANAGE')"
          icon="i-lucide-plug"
          variant="ghost"
          color="slate"
          size="sm"
          class="ms-auto"
          @click="router.push({ name: 'ai_agent_connectors' })"
        />
      </SectionTitle>
      <ul
        v-if="options.lookups.length"
        class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
        :class="{ 'opacity-50': !draft.account_access }"
      >
        <li
          v-for="lookup in options.lookups"
          :key="lookup"
          class="flex items-center gap-2.5 h-11 text-body-main text-n-slate-12"
        >
          <span
            class="i-lucide-plug size-4 text-n-slate-10"
            aria-hidden="true"
          />
          {{ lookup }}
        </li>
      </ul>
      <p v-else class="m-0 text-body-main text-n-slate-10">
        {{ t('AI_AGENT.VOICE.CONNECTORS.EMPTY') }}
      </p>
    </section>
  </div>
</template>
