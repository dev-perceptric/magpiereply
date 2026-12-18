import { watch } from 'vue';

// English ships with the dashboard and is the fallback for any missing key.
const englishFiles = import.meta.glob('./locale/en/*.json', {
  eager: true,
  import: 'default',
});

// Every other language is fetched the first time someone uses it, so the dashboard
// doesn't download and read some 40 languages to show one.
// One line per dashboard locale enabled in config/initializers/languages.rb.
// A locale enabled there but missing here renders in English until its line is added.
const otherLanguageFiles = import.meta.glob(
  [
    './locale/ar/*.json',
    './locale/bg/*.json',
    './locale/ca/*.json',
    './locale/cs/*.json',
    './locale/da/*.json',
    './locale/de/*.json',
    './locale/el/*.json',
    './locale/es/*.json',
    './locale/et/*.json',
    './locale/fa/*.json',
    './locale/fi/*.json',
    './locale/fr/*.json',
    './locale/he/*.json',
    './locale/hu/*.json',
    './locale/id/*.json',
    './locale/is/*.json',
    './locale/it/*.json',
    './locale/ja/*.json',
    './locale/ko/*.json',
    './locale/lt/*.json',
    './locale/lv/*.json',
    './locale/ml/*.json',
    './locale/nl/*.json',
    './locale/no/*.json',
    './locale/pl/*.json',
    './locale/pt/*.json',
    './locale/pt_BR/*.json',
    './locale/ro/*.json',
    './locale/ru/*.json',
    './locale/sk/*.json',
    './locale/sl/*.json',
    './locale/sr/*.json',
    './locale/sv/*.json',
    './locale/ta/*.json',
    './locale/th/*.json',
    './locale/tr/*.json',
    './locale/uk/*.json',
    './locale/uz/*.json',
    './locale/vi/*.json',
    './locale/zh_CN/*.json',
    './locale/zh_TW/*.json',
  ],
  { import: 'default' }
);

const localeOf = path => path.split('/')[2];

const mergeFiles = files =>
  files.reduce((merged, translations) => ({ ...merged, ...translations }), {});

const englishMessages = mergeFiles(Object.values(englishFiles));

const loadersByLocale = {};
Object.entries(otherLanguageFiles).forEach(([path, load]) => {
  const locale = localeOf(path);
  loadersByLocale[locale] = [...(loadersByLocale[locale] || []), load];
});

export const LOCALES = ['en', ...Object.keys(loadersByLocale)];

// The messages of one dashboard language, or null when it isn't one of LOCALES.
export const loadLocaleMessages = async locale => {
  if (locale === 'en') return englishMessages;
  const loaders = loadersByLocale[locale];
  if (!loaders) return null;
  return mergeFiles(await Promise.all(loaders.map(load => load())));
};

// Loads the dashboard language whenever it changes to one not loaded yet. Until it arrives,
// text shows in English.
export const loadLanguagesOnUse = i18n => {
  watch(
    () => i18n.global.locale.value,
    async locale => {
      if (i18n.global.availableLocales.includes(locale)) return;
      const messages = await loadLocaleMessages(locale);
      if (messages) i18n.global.setLocaleMessage(locale, messages);
    },
    { immediate: true }
  );
};

export default { en: englishMessages };
