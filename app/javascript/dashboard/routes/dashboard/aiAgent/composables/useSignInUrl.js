import { ref } from 'vue';
import mcpConnectionsAPI from 'dashboard/api/mcpConnections';

// The address an AI app can sign in at without a key. It stays empty while that's off, loading or unknown.
export const useSignInUrl = () => {
  const signInUrl = ref('');

  const loadSignInUrl = async () => {
    try {
      const { data } = await mcpConnectionsAPI.get();
      if (data.enabled) signInUrl.value = data.url;
    } catch {
      // Keys still work, so the page stays as it is without signing in.
      signInUrl.value = '';
    }
  };

  return { signInUrl, loadSignInUrl };
};
