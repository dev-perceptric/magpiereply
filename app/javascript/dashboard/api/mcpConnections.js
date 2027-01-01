import ApiClient from './ApiClient';

// The AI apps the signed-in person connected, in any of their accounts.
export default new ApiClient('profile/mcp_connections', {
  accountScoped: false,
});
