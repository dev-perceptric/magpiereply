# Set up Magpie wizard: implementation plan

**Goal:** Build the six-step wizard in `docs/superpowers/specs/2026-12-23-setup-wizard-design.md`.

**Architecture:** One route, `ai_agent_setup`, holds the state in `useSetupWizard` and shows one step component at a
time. Every step draws itself inside `WizardPage`, the frame later wizards share.

**Tech stack:** Vue 3, Vuex, vue-i18n, Tailwind tokens, Vitest, Rails, RSpec. No new packages.

## Global constraints

- Tailwind tokens only, green accent, `text-pretty` on body text, copy only in `en`.
- Copy speaks to "you", in plain words.
- Paths below are inside `app/javascript/dashboard/routes/dashboard/aiAgent/` unless they start at the repo root.

## Review focus

- An address typed as `HTTPS://Www.Shop.com/about?x=1` reuses the `shop.com` inbox instead of adding a second one.
- A site Magpie can't read shows why, and the person can still go on.
- Pressing Continue twice makes one inbox.
- Someone with other unpublished changes never has them published by the wizard.
- A saved step from a deleted inbox starts again at the website.

## Tasks

- [x] **1. Server:** `widget_seen` in `app/controllers/api/v1/accounts/ai_agents/setups_controller.rb`, a list of website
      inbox ids with a visitor. Test in `spec/requests/api/v1/accounts/ai_agent_shell_spec.rb`: a widget with a contact
      inbox is listed; one without, an email inbox and another account's widget are not.
- [x] **2. Address and place helpers:** `helpers/websiteAddress.js` (`toWebsiteUrl(text)` gives a URL or `''`,
      `hostOf(text)` drops `www.`), `helpers/setupProgress.js` (`readSetupProgress(accountId)`,
      `saveSetupProgress(accountId, value)`, `clearSetupProgress(accountId)`, `rememberSetupReturn()`,
      `takeSetupReturn()`).
- [x] **3. Drawings:** `figures/` and `components/HairlineFigure.vue` (props `name`, `still`, `hold`).
- [x] **4. Frame:** `components/wizard/WizardPage.vue` (props `name`, `title`, `help`, `step`, `steps`; slots default,
      `actions`, `stage`; emits `back`), `WizardChoice.vue`, `BrowserPicture.vue`, `ChatPicture.vue`, `ReplyFlow.vue`.
- [x] **5. State:** `composables/useSetupWizard.js`: `load`, `saveWebsite`, `refreshSources`, `turnOn`.
- [x] **6. Steps and page:** `components/setup/Step*.vue`, `pages/SetupWizard.vue`, the route, the sidebar highlight.
- [x] **7. Ways in:** the Get started card, Continue after sign-up, and coming back from an Intercom sign-in.
- [x] **8. Check:** all AI Agent, onboarding and sidebar tests, lint, and screenshots in light, dark and phone width.
