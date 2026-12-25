const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const { withDangerousMod } = require('expo/config-plugins')

/** Milliseconds. What goes away takes less than what comes */
const OPEN = 340
const CLOSE = 260

const XMLNS = 'xmlns:android="http://schemas.android.com/apk/res/android"'

/**
 * Very slow at the end, like what moves in the water. The first frames are the
 * ones that get lost while a screen is mounted, so it does not start at once.
 */
const EASING = `<pathInterpolator ${XMLNS}
    android:controlX1="0.2" android:controlY1="0"
    android:controlX2="0" android:controlY2="1" />`

function getAnimation(duration, moves) {
  return `<set ${XMLNS}
    android:interpolator="@anim/medusa_transition"
    android:shareInterpolator="true"
    android:duration="${duration}">
    ${moves.join('\n    ')}
</set>`
}

function slide(axis, from, to) {
  return `<translate android:from${axis}Delta="${from}" android:to${axis}Delta="${to}" />`
}

function fade(from, to) {
  return `<alpha android:fromAlpha="${from}" android:toAlpha="${to}" />`
}

/**
 * The names are the ones of react-native-screens, and the resources of an app
 * win over the ones of its libraries.
 */
const FILES = {
  medusa_transition: EASING,

  // `ios_from_right`: the screen below moves less and gets darker, so it can
  // be seen which one is on top
  rns_ios_from_right_foreground_open: getAnimation(OPEN, [
    slide('X', '100%', '0%')
  ]),
  rns_ios_from_right_background_open: getAnimation(OPEN, [
    slide('X', '0%', '-24%'),
    fade(1, 0.4)
  ]),
  rns_ios_from_right_background_close: getAnimation(CLOSE, [
    slide('X', '-24%', '0%'),
    fade(0.4, 1)
  ]),
  rns_ios_from_right_foreground_close: getAnimation(CLOSE, [
    slide('X', '0%', '100%')
  ]),

  // `slide_from_bottom`. The one below has the same file to open and to close
  rns_slide_in_from_bottom: getAnimation(OPEN, [slide('Y', '100%', '0%')]),
  rns_slide_out_to_bottom: getAnimation(CLOSE, [slide('Y', '0%', '100%')]),
  rns_no_animation_medium: getAnimation(OPEN, [fade(1, 1)])
}

/** Changes how the screens move on Android, which has no setting for it */
module.exports = function withScreenTransitions(config) {
  return withDangerousMod(config, [
    'android',
    (android) => {
      const folder = join(
        android.modRequest.platformProjectRoot,
        'app/src/main/res/anim'
      )
      mkdirSync(folder, { recursive: true })
      for (const [name, content] of Object.entries(FILES))
        writeFileSync(
          join(folder, `${name}.xml`),
          `<?xml version="1.0" encoding="utf-8"?>\n${content}\n`
        )
      return android
    }
  ])
}
