import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import {
  forgetImportSignIn,
  isImportSignIn,
  kindForProvider,
} from '../constants/imports';

// The team's apps, and signing in and out of them. An app's own sign-in page sends the
// admin back to Connectors with how it went.
export const useAppConnections = () => {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();

  const apps = ref([]);
  const isLoaded = ref(false);
  // The provider whose sign-in or removal is under way.
  const busy = ref('');

  const errorMessage = error =>
    error?.response?.data?.error || t('AI_AGENT_SETTINGS.APPS.ERROR');

  const load = async () => {
    try {
      const { data } = await aiAgentAPI.apps();
      apps.value = data.apps;
      isLoaded.value = true;
    } catch (error) {
      useAlert(errorMessage(error));
    }
  };

  // A Shopify sign-in started from Content's Import dialog goes on to Content, which finishes the import.
  const showReturn = () => {
    const { app, result, message, ...rest } = route.query;
    if (!app || !message) return;
    if (isImportSignIn(kindForProvider(app))) {
      router.replace({
        name: 'ai_agent_content',
        params: route.params,
        query: { ...rest, app, result, message },
      });
      return;
    }
    useAlert(message);
    router.replace({ query: rest });
  };

  // Shopify signs in per store, so it also needs the store's address.
  const connect = async (provider, shop) => {
    busy.value = provider;
    try {
      const { data } = shop
        ? await aiAgentAPI.connectApp(provider, shop)
        : await aiAgentAPI.connectApp(provider);
      forgetImportSignIn();
      window.location.assign(data.authorize_url);
    } catch (error) {
      useAlert(errorMessage(error));
      busy.value = '';
    }
  };

  const disconnect = async provider => {
    busy.value = provider;
    try {
      await aiAgentAPI.disconnectApp(provider);
      await load();
      return true;
    } catch (error) {
      useAlert(errorMessage(error));
      return false;
    } finally {
      busy.value = '';
    }
  };

  return { apps, isLoaded, busy, load, showReturn, connect, disconnect };
};
