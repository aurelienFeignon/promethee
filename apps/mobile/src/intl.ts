/**
 * Intl APIs that Hermes lacks on Android, loaded first by `index.ts`
 * before i18n. Without `Intl.PluralRules`, intl-messageformat cannot format
 * `{count, plural, …}` and i18next-icu shows the raw ICU message. The
 * polyfill only installs itself when the engine has no plural rules, with
 * the data of the app's two languages.
 */
import '@formatjs/intl-pluralrules/polyfill.js'
import '@formatjs/intl-pluralrules/locale-data/fr.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
