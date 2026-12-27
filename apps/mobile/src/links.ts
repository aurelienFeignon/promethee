import { Linking } from 'react-native'

/**
 * Opens a page, a phone number or a text in the app of the phone that
 * takes it; false when none does (a tablet without telephony, a phone
 * without browser).
 */
export const tryOpen = (url: string) =>
  Linking.openURL(url).then(
    () => true,
    () => false,
  )

/** Opens a page in the browser; a phone without one does nothing. */
export const openPage = (url: string) => void tryOpen(url)
