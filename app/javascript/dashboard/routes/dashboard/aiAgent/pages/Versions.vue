<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { dynamicTime } from 'shared/helpers/timeHelper';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import { TRAIN_SECTIONS } from '../constants/trainSections';
import SectionTitle from '../components/SectionTitle.vue';

const { t } = useI18n();
const { published, reloadNeeds } = inject('aiAgent');

const isLoading = ref(true);
const releases = ref([]);
const liveNumber = ref(null);
const isRollingBack = ref(false);
const rollbackDialog = ref(null);
// The version the roll back dialog is asking about.
const target = ref(null);

const newestFirst = computed(() =>
  [...releases.value].sort((a, b) => b.number - a.number)
);

const load = async () => {
  try {
    const { data } = await aiAgentAPI.releases();
    releases.value = data.releases;
    liveNumber.value = data.live;
  } catch (error) {
    useAlert(error?.response?.data?.error || t('AI_AGENT.VERSIONS.LOAD_ERROR'));
  } finally {
    isLoading.value = false;
  }
};

const timeOf = release =>
  dynamicTime(Math.floor(new Date(release.created_at).getTime() / 1000));

// Name and tone (basics) and the agent section share the Agent page, so they share a chip.
const sectionsOf = release => {
  const byKey = new Map();
  release.sections.forEach(name => {
    const section = TRAIN_SECTIONS[name];
    if (section) byKey.set(section.key, section);
  });
  return [...byKey.values()];
};

const askRollback = release => {
  target.value = release;
  rollbackDialog.value.open();
};

const rollBack = async () => {
  isRollingBack.value = true;
  try {
    await aiAgentAPI.rollbackRelease(target.value.number);
    published.value += 1;
    rollbackDialog.value.close();
    await Promise.all([load(), reloadNeeds?.()]);
  } catch (error) {
    rollbackDialog.value.close();
    useAlert(
      error?.response?.data?.error || t('AI_AGENT.VERSIONS.ROLL_BACK_ERROR')
    );
  } finally {
    isRollingBack.value = false;
  }
};

onMounted(load);
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.VERSIONS.TITLE')" />
    <div v-if="isLoading" class="flex justify-center py-20">
      <Spinner />
    </div>
    <div
      v-else-if="!newestFirst.length"
      class="flex flex-col items-center gap-3 py-16 text-center"
    >
      <span
        class="flex items-center justify-center size-12 rounded-full bg-n-alpha-2"
      >
        <span
          class="i-lucide-git-branch size-6 text-n-slate-11"
          aria-hidden="true"
        />
      </span>
      <p class="mb-0 text-body-main text-n-slate-11 text-balance">
        {{ t('AI_AGENT.VERSIONS.EMPTY') }}
      </p>
    </div>
    <ul v-else class="reset-base list-none flex flex-col gap-3">
      <li
        v-for="release in newestFirst"
        :key="release.number"
        data-test="release"
        class="flex items-start gap-3 p-4 rounded-lg outline outline-1 outline-n-weak"
      >
        <span
          class="i-lucide-git-commit-horizontal size-5 mt-0.5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        <div class="flex flex-col flex-1 min-w-0 gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <SectionTitle
              icon="i-lucide-git-commit-horizontal"
              :title="
                t('AI_AGENT.VERSIONS.VERSION', { number: release.number })
              "
            />
            <Label
              v-if="release.number === liveNumber"
              :label="t('AI_AGENT.VERSIONS.LIVE')"
              color="teal"
              compact
            >
              <template #icon>
                <span class="i-lucide-radio size-3" aria-hidden="true" />
              </template>
            </Label>
            <Label
              v-else
              :label="t('AI_AGENT.VERSIONS.PREVIOUSLY_LIVE')"
              color="slate"
              compact
            >
              <template #icon>
                <span class="i-lucide-history size-3" aria-hidden="true" />
              </template>
            </Label>
          </div>
          <p
            class="flex items-center gap-1.5 mb-0 text-body-main text-n-slate-11 text-pretty"
          >
            <span
              class="i-lucide-user-round size-4 shrink-0"
              aria-hidden="true"
            />
            {{
              t('AI_AGENT.VERSIONS.PUBLISHED_BY', {
                name: release.by,
                time: timeOf(release),
              })
            }}
          </p>
          <p
            v-if="release.rolled_back_from"
            class="flex items-center gap-1.5 mb-0 text-body-main text-n-slate-12 text-pretty"
          >
            <span class="i-lucide-undo-2 size-4 shrink-0" aria-hidden="true" />
            {{
              t('AI_AGENT.VERSIONS.ROLLED_BACK_TO', {
                number: release.rolled_back_from,
              })
            }}
          </p>
          <p
            v-if="release.note"
            class="flex items-start gap-1.5 mb-0 text-body-main text-n-slate-12 text-pretty"
          >
            <span
              class="i-lucide-sticky-note size-4 mt-0.5 shrink-0 text-n-slate-11"
              aria-hidden="true"
            />
            {{ release.note }}
          </p>
          <ul
            v-if="sectionsOf(release).length"
            class="reset-base list-none flex flex-wrap gap-1.5"
          >
            <li v-for="section in sectionsOf(release)" :key="section.key">
              <Label :label="t(`AI_AGENT.NAV.${section.key}`)" compact>
                <template #icon>
                  <span
                    :class="section.icon"
                    class="size-3"
                    aria-hidden="true"
                  />
                </template>
              </Label>
            </li>
          </ul>
        </div>
        <Button
          v-if="release.number !== liveNumber"
          :label="t('AI_AGENT.VERSIONS.ROLL_BACK')"
          icon="i-lucide-undo-2"
          variant="ghost"
          color="slate"
          size="sm"
          @click="askRollback(release)"
        />
      </li>
    </ul>
    <Dialog
      ref="rollbackDialog"
      type="alert"
      :title="t('AI_AGENT.VERSIONS.CONFIRM_TITLE', { number: target?.number })"
      :description="
        t('AI_AGENT.VERSIONS.CONFIRM_BODY', { number: target?.number })
      "
      @confirm="rollBack"
    >
      <template #footer>
        <div class="flex items-center justify-between w-full gap-3">
          <Button
            type="button"
            variant="faded"
            color="slate"
            icon="i-lucide-x"
            :label="t('AI_AGENT.PUBLISH.CANCEL')"
            class="w-full"
            @click="rollbackDialog.close()"
          />
          <Button
            type="submit"
            color="ruby"
            icon="i-lucide-undo-2"
            :label="t('AI_AGENT.VERSIONS.ROLL_BACK')"
            :is-loading="isRollingBack"
            class="w-full"
          />
        </div>
      </template>
    </Dialog>
  </div>
</template>
