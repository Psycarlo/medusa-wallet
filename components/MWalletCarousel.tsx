import { useRouter } from 'expo-router'
import { useRef } from 'react'
import { ScrollView, type ScrollViewInstance, StyleSheet } from 'react-native'

import useT from '@/hooks/useT'
import { useWalletsStore } from '@/store/wallets'
import { Colors, radius, screenPadding, space } from '@/styles'
import type { Wallet } from '@/types/wallet'
import { getWalletColor } from '@/utils/wallet'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MSkeleton from './MSkeleton'
import MText from './MText'
import MWalletCard, { CARD_HEIGHT, CARD_WIDTH } from './MWalletCard'

type MWalletCarouselProps = {
  wallets: Wallet[]
  loading: boolean
}

export default function MWalletCarousel({
  wallets,
  loading
}: MWalletCarouselProps) {
  const t = useT()
  const router = useRouter()
  const walletColors = useWalletsStore((state) => state.walletColors)
  const scrollRef = useRef<ScrollViewInstance>(null)
  const contentWidth = useRef(0)

  // Without its last card, Android would keep showing the place where it was
  function handleContentSize(width: number) {
    if (width < contentWidth.current) scrollRef.current?.scrollToEnd()
    contentWidth.current = width
  }

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      onContentSizeChange={handleContentSize}
      showsHorizontalScrollIndicator={false}
      snapToInterval={CARD_WIDTH + space.sm}
      decelerationRate="fast"
      // To the edges of the screen, out of the margins of the list
      style={styles.carousel}
      contentContainerStyle={styles.content}
    >
      {loading && (
        <MSkeleton width={CARD_WIDTH} height={CARD_HEIGHT} radius={radius.md} />
      )}
      {wallets.map((wallet) => (
        <MWalletCard
          key={wallet.id}
          wallet={wallet}
          color={getWalletColor(wallet, walletColors)}
          onPress={() =>
            router.navigate({
              pathname: '/wallet/[id]',
              params: { id: wallet.id }
            })
          }
        />
      ))}
      <MPressable
        accessibilityLabel={t('newWallet')}
        onPress={() => router.navigate('/wallet/new')}
        style={styles.newCard}
      >
        <MIcon name="plus" size={24} color={Colors.bitcoin} />
        <MText size="caption" weight="medium" color="muted" center>
          {t('newWallet')}
        </MText>
      </MPressable>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  carousel: {
    marginHorizontal: -screenPadding
  },
  content: {
    gap: space.sm,
    paddingHorizontal: screenPadding
  },
  newCard: {
    width: 112,
    height: CARD_HEIGHT,
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
