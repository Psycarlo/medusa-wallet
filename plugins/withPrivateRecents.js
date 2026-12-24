const { withMainActivity } = require('expo/config-plugins')

const ANCHOR = 'super.onCreate(null)'
const CODE = `${ANCHOR}
    // Balances don't belong in the app switcher. React Native stops drawing
    // before Android takes the picture, so it can't cover them by itself
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      setRecentsScreenshotEnabled(false)
    }`

/** Keeps the content of the app out of the Android app switcher */
module.exports = function withPrivateRecents(config) {
  return withMainActivity(config, (activity) => {
    const { contents } = activity.modResults
    if (contents.includes('setRecentsScreenshotEnabled')) return activity
    if (!contents.includes(ANCHOR))
      throw new Error('withPrivateRecents: MainActivity changed, update ANCHOR')

    activity.modResults.contents = contents.replace(ANCHOR, CODE)
    return activity
  })
}
