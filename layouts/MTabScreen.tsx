import { useScrollToTop } from 'expo-router'
import { useRef } from 'react'
import { ScrollView, type ScrollViewInstance, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import MText from '@/components/MText'
import useTabBarSpace from '@/hooks/useTabBarSpace'
import { screenPadding, space } from '@/styles'

import MStack from './MStack'

type MTabScreenProps = {
  title: string
  description?: string
  refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl']
  children: React.ReactNode
}

/** Screen of a tab, with its content behind the floating navigation */
export default function MTabScreen({
  title,
  description,
  refreshControl,
  children
}: MTabScreenProps) {
  const { top } = useSafeAreaInsets()
  const bottomSpace = useTabBarSpace()
  const scrollRef = useRef<ScrollViewInstance>(null)
  // Pressing the tab again
  useScrollToTop(scrollRef)

  return (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      contentContainerStyle={[
        styles.content,
        { paddingTop: top + space.md, paddingBottom: bottomSpace }
      ]}
    >
      <MStack gap="xxs">
        <MText accessibilityRole="header" size="heading" weight="bold">
          {title}
        </MText>
        {!!description && <MText color="muted">{description}</MText>}
      </MStack>
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: space.lg,
    paddingHorizontal: screenPadding
  }
})
