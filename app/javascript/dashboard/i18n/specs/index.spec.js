import languagesConfig from '../../../../../config/initializers/languages.rb?raw';
import { nextTick } from 'vue';
import { createI18n } from 'vue-i18n';
import { flushPromises } from '@vue/test-utils';
import messages, {
  LOCALES,
  loadLanguagesOnUse,
  loadLocaleMessages,
} from '../index';

const localeFiles = import.meta.glob('../locale/*/*.json', {
  eager: true,
  import: 'default',
});

describe('dashboard i18n', () => {
  it('offers exactly the locales enabled in the backend', () => {
    const enabledLocales = Array.from(
      languagesConfig.matchAll(/iso_639_1_code: '([^']+)', enabled: true/g),
      match => match[1]
    );

    expect([...LOCALES].sort()).toEqual(enabledLocales.sort());
  });

  it('ships only English with the dashboard', () => {
    expect(Object.keys(messages)).toEqual(['en']);
  });

  it('merges every file of a locale without overwriting a key', async () => {
    const loaded = Object.fromEntries(
      await Promise.all(
        LOCALES.map(async locale => [locale, await loadLocaleMessages(locale)])
      )
    );

    Object.entries(localeFiles).forEach(([path, translations]) => {
      const locale = path.split('/')[2];
      if (!loaded[locale]) return;

      Object.entries(translations).forEach(([key, value]) => {
        expect(loaded[locale][key], `${path} ${key}`).toEqual(value);
      });
    });
  });

  it('has nothing to load for a language the dashboard does not offer', async () => {
    expect(await loadLocaleMessages('xx')).toBeNull();
  });

  it('loads a language the first time the dashboard switches to it', async () => {
    const i18n = createI18n({
      legacy: false,
      locale: 'en',
      fallbackLocale: 'en',
      messages,
    });
    loadLanguagesOnUse(i18n);

    i18n.global.locale.value = 'de';
    await nextTick();
    await flushPromises();

    expect(i18n.global.availableLocales).toContain('de');
    expect(i18n.global.getLocaleMessage('de')).toEqual(
      await loadLocaleMessages('de')
    );
  });
});
