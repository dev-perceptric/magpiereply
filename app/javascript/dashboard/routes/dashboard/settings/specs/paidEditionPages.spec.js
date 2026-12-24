// Loaded first, as in the app: these files and the router import each other.
import 'dashboard/routes';
import audit from '../auditlogs/audit.routes';
import customRoles from '../customRoles/customRole.routes';
import sla from '../sla/sla.routes';
import reports from '../reports/reports.routes';

const metaOf = (module, name) => {
  const find = routes =>
    routes.reduce(
      (found, route) =>
        found ||
        (route.name === name ? route : find(route.children || [])) ||
        null,
      null
    );
  return find(module.routes).meta;
};

// The code behind these pages is in the paid upstream edition, which MagpieReply doesn't ship. The sidebar and the
// command bar read these types, so the pages stay out of both.
describe('pages from the paid upstream edition', () => {
  it.each([
    ['auditlogs_list', audit],
    ['custom_roles_list', customRoles],
    ['sla_list', sla],
    ['sla_reports', reports],
  ])('shows %s only when that edition is installed', (name, module) => {
    expect(metaOf(module, name).installationTypes).toEqual(['enterprise']);
  });

  it('keeps the other reports for everyone', () => {
    expect(metaOf(reports, 'csat_reports').installationTypes).toBeUndefined();
  });
});
