// First of all: the Intl APIs that Hermes lacks, before i18n.
import './src/intl'
import { registerRootComponent } from 'expo'
import { App } from './src/App'

registerRootComponent(App)
