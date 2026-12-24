// Expo detects the pnpm workspace and watches the shared packages.
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// The shared packages are TypeScript sources that import their siblings
// with the `.js` extension of compiled ESM (`./locales.js`): fall back to
// the extensionless name, which Metro resolves to the `.ts` file.
const resolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = resolveRequest ?? context.resolveRequest
  try {
    return resolve(context, moduleName, platform)
  } catch (error) {
    if (!/^\.{1,2}\/.*\.js$/.test(moduleName)) throw error
    return resolve(context, moduleName.slice(0, -3), platform)
  }
}

module.exports = config
