import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardStickyView
} from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import MIconButton from '@/components/MIconButton'
import MText from '@/components/MText'
import useBackButton from '@/hooks/useBackButton'
import useT from '@/hooks/useT'
import { Colors, headerHeight, screenPadding, space, touchSize } from '@/styles'

type MScreenProps = {
  title?: string
  /** How to leave: `close` for tasks that start and end, like paying */
  leave?: 'back' | 'close' | 'none'
  /** Instead of going back, also with the back button of Android */
  onLeave?: () => void
  /** At the end of the header */
  right?: React.ReactNode
  /** `false` for screens with their own list, or that must not move */
  scroll?: boolean
  /** Always visible at the bottom, above the keyboard */
  footer?: React.ReactNode
  children: React.ReactNode
}

/** Header, margins, safe areas and keyboard of every screen */
export default function MScreen({
  title,
  leave = 'back',
  onLeave,
  right,
  scroll = true,
  footer,
  children
}: MScreenProps) {
  const t = useT()
  const router = useRouter()
  const { top, bottom } = useSafeAreaInsets()
  const [footerHeight, setFooterHeight] = useState(0)
  useBackButton(onLeave)

  function handleLeave() {
    if (onLeave) onLeave()
    // Opened from a link there is nothing to go back to
    else if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  const bottomSpace = { paddingBottom: bottom + space.md }

  return (
    <View style={[styles.screen, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={styles.side}>
          {leave !== 'none' && (
            <MIconButton
              icon={leave}
              label={leave === 'back' ? t('back') : t('close')}
              onPress={handleLeave}
            />
          )}
        </View>
        {!!title && (
          <MText
            accessibilityRole="header"
            size="title"
            weight="semibold"
            center
            numberOfLines={1}
            style={styles.title}
          >
            {title}
          </MText>
        )}
        <View style={[styles.side, styles.right]}>{right}</View>
      </View>
      {scroll ? (
        <KeyboardAwareScrollView
          // The focused input stays above the keyboard and the footer
          bottomOffset={footerHeight + space.md}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.content}
          contentContainerStyle={[styles.scrollContent, !footer && bottomSpace]}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={styles.content}>
          {children}
        </KeyboardAvoidingView>
      )}
      {footer && (
        <KeyboardStickyView
          offset={{ opened: bottom }}
          style={[styles.footer, bottomSpace]}
          onLayout={({ nativeEvent }) =>
            setFooterHeight(nativeEvent.layout.height)
          }
        >
          {footer}
        </KeyboardStickyView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark
  },
  header: {
    height: headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs
  },
  side: {
    minWidth: touchSize,
    flexDirection: 'row'
  },
  right: {
    justifyContent: 'flex-end'
  },
  title: {
    flex: 1
  },
  content: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: space.xs,
    paddingHorizontal: screenPadding,
    gap: space.lg
  },
  footer: {
    paddingTop: space.sm,
    paddingHorizontal: screenPadding,
    gap: space.xs,
    backgroundColor: Colors.dark
  }
})
