import {
  type BottomSheetBackgroundProps,
  BottomSheetModal,
  BottomSheetScrollView
} from '@gorhom/bottom-sheet'
import {
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
  useState
} from 'react'
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import useBackButton from '@/hooks/useBackButton'
import useT from '@/hooks/useT'
import { countOpenSheet } from '@/store/sheets'
import { Colors, radius, screenPadding, space, touchSize } from '@/styles'

import MBottomSheetBackdrop from './MBottomSheetBackdrop'
import MIconButton from './MIconButton'
import MText from './MText'

/** Part of the screen a sheet can take before its content scrolls */
const MAX_HEIGHT = 0.88

type MSheetRef = Pick<BottomSheetModal, 'present' | 'dismiss'>

type MBottomSheetProps = {
  /** Opened with `present()` and closed with `dismiss()` */
  ref: RefObject<MSheetRef | null>
  title: string
  onClose?: () => void
  children: React.ReactNode
}

// The ones of the library have labels in English for screen readers, which
// don't need them: the close button does the same
function SheetBackground({ style }: BottomSheetBackgroundProps) {
  return <View pointerEvents="none" style={[style, styles.background]} />
}

function SheetHandle() {
  return (
    <View style={styles.handleArea}>
      <View style={styles.handle} />
    </View>
  )
}

/** As tall as its content. Drawn above everything, the navigation included */
export default function MBottomSheet({
  ref,
  title,
  onClose,
  children
}: MBottomSheetProps) {
  const t = useT()
  const { bottom } = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [isOpen, setIsOpen] = useState(false)
  const modalRef = useRef<BottomSheetModal>(null)

  function close() {
    modalRef.current?.dismiss()
  }

  useImperativeHandle(ref, () => ({
    present: () => {
      // The one of the screen would stay on top of the sheet
      Keyboard.dismiss()
      modalRef.current?.present()
    },
    dismiss: () => modalRef.current?.dismiss()
  }))

  // The sheet closes before leaving the screen
  useBackButton(isOpen ? close : undefined)
  useEffect(() => (isOpen ? countOpenSheet() : undefined), [isOpen])

  function handleDismiss() {
    setIsOpen(false)
    Keyboard.dismiss()
    onClose?.()
  }

  return (
    <BottomSheetModal
      ref={modalRef}
      enableDynamicSizing
      maxDynamicContentSize={height * MAX_HEIGHT}
      backdropComponent={MBottomSheetBackdrop}
      keyboardBlurBehavior="restore"
      // Nothing resizes in an edge-to-edge app: the sheet moves up by itself
      android_keyboardInputMode="adjustPan"
      // As one element, a screen reader could not reach what is inside
      accessible={false}
      accessibilityRole="none"
      accessibilityLabel={title}
      backgroundComponent={SheetBackground}
      handleComponent={SheetHandle}
      onChange={(index) => setIsOpen(index >= 0)}
      onDismiss={handleDismiss}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottom + space.md }
        ]}
      >
        <View style={styles.header}>
          <MText
            accessibilityRole="header"
            size="title"
            weight="semibold"
            style={styles.title}
          >
            {title}
          </MText>
          <MIconButton
            inline
            icon="close"
            label={t('close')}
            size={20}
            color={Colors.muted}
            onPress={close}
          />
        </View>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}

const styles = StyleSheet.create({
  background: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: Colors.border
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: space.sm
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: Colors.borderStrong
  },
  content: {
    paddingHorizontal: screenPadding,
    gap: space.md
  },
  header: {
    minHeight: touchSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  title: {
    flex: 1
  }
})

export type { MSheetRef }
