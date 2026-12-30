// Copies the API specs into the docs site: node script/sync_docs_api.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
// The spec describes audit logs, but MagpieReply doesn't have them.
const MISSING_PATH = '/api/v1/accounts/{account_id}/audit_logs';
// Platform tokens belong to whoever runs the server, so customers can't make one.
const SERVER_ONLY_SIGN_INS = ['platformAppBearerAuth', 'platformAppApiKey'];

['application', 'client'].forEach(name => {
  const source = new URL(`swagger/tag_groups/${name}_swagger.json`, root);
  const spec = JSON.parse(readFileSync(source, 'utf8'));
  delete spec.paths[MISSING_PATH];
  SERVER_ONLY_SIGN_INS.forEach(
    signIn => delete spec.components.securitySchemes[signIn]
  );
  const target = new URL(`help-docs/api-reference/${name}.json`, root);
  writeFileSync(target, `${JSON.stringify(spec, null, 2)}\n`);
});
