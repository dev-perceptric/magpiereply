import { createI18n } from 'vue-i18n';
import settings from 'dashboard/i18n/locale/en/settings.json';

// An unescaped @ in a message is link syntax to vue-i18n, so the text fails to compile.
describe('billing copy with an email address', () => {
  const { t } = createI18n({
    legacy: false,
    locale: 'en',
    messages: { en: settings },
  }).global;

  it.each([
    'BILLING_SETTINGS.PLANS.FOOTNOTE',
    'BILLING_SETTINGS.STATUS.EXEMPT',
  ])('shows the address in %s', key => {
    expect(t(key)).toContain('hello@magpiereply.com');
  });
});
