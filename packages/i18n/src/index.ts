import { createInstance } from 'i18next'
import ICU from 'i18next-icu'
import { locales, fallbackLocale } from './locales.js'
import type { Locale } from './locales.js'
import frCommon from './messages/fr/common.json'
import frNavigation from './messages/fr/navigation.json'
import frDashboard from './messages/fr/dashboard.json'
import frErrors from './messages/fr/errors.json'
import enCommon from './messages/en/common.json'
import enNavigation from './messages/en/navigation.json'
import enDashboard from './messages/en/dashboard.json'
import enErrors from './messages/en/errors.json'

import frCurriculum from './messages/fr/curriculum.json'
import enCurriculum from './messages/en/curriculum.json'
import frProjects from './messages/fr/projects.json'
import enProjects from './messages/en/projects.json'
import frSkills from './messages/fr/skills.json'
import enSkills from './messages/en/skills.json'
import frLibrary from './messages/fr/library.json'
import enLibrary from './messages/en/library.json'
import frInventory from './messages/fr/inventory.json'
import enInventory from './messages/en/inventory.json'
import frMaterials from './messages/fr/materials.json'
import enMaterials from './messages/en/materials.json'
import frAuth from './messages/fr/auth.json'
import enAuth from './messages/en/auth.json'
import frMobile from './messages/fr/mobile.json'
import frAccounts from './messages/fr/accounts.json'
import enAccounts from './messages/en/accounts.json'
import enMobile from './messages/en/mobile.json'
import frAssistant from './messages/fr/assistant.json'
import enAssistant from './messages/en/assistant.json'

export * from './locales.js'

export const resources = {
  fr: {
    common: frCommon,
    navigation: frNavigation,
    dashboard: frDashboard,
    errors: frErrors,
    auth: frAuth,
    library: frLibrary,
    skills: frSkills,
    projects: frProjects,
    inventory: frInventory,
    materials: frMaterials,
    curriculum: frCurriculum,
    mobile: frMobile,
    accounts: frAccounts,
    assistant: frAssistant,
  },
  en: {
    common: enCommon,
    navigation: enNavigation,
    dashboard: enDashboard,
    errors: enErrors,
    auth: enAuth,
    library: enLibrary,
    skills: enSkills,
    projects: enProjects,
    inventory: enInventory,
    materials: enMaterials,
    curriculum: enCurriculum,
    mobile: enMobile,
    accounts: enAccounts,
    assistant: enAssistant,
  },
}

export async function createI18n(locale: Locale = fallbackLocale) {
  const instance = createInstance()
  await instance.use(ICU).init({
    resources,
    lng: locale,
    fallbackLng: fallbackLocale,
    supportedLngs: locales,
    ns: Object.keys(resources.fr),
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  })
  return instance
}
