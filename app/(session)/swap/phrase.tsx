import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MEmptyState from '@/components/MEmptyState'
import MIdentityCheck from '@/components/MIdentityCheck'
import MNotice from '@/components/MNotice'
import MText from '@/components/MText'
import SwapGate from '@/components/swap/SwapGate'
import SwapPhraseCheck from '@/components/swap/SwapPhraseCheck'
import useSecretScreen from '@/hooks/useSecretScreen'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import { useSwapsStore } from '@/store/swaps'
import { Colors, radius, space } from '@/styles'
import { getOldPhrases, getPhrase } from '@/swaps/wallet'
import haptics from '@/utils/haptics'

function Words() {
  const t = useT()
  const router = useRouter()
  const wallet = useSwapsStore((state) => state.wallet)
  const setWallet = useSwapsStore((state) => state.setWallet)
  const isProtected = useSecretScreen()
  const [step, setStep] = useState<'read' | 'check' | 'wrong'>('read')

  const words = getPhrase()?.split(' ')
  const oldPhrases = getOldPhrases()

  if (!words)
    return (
      <MScreen title={t('swap.phrase.title')}>
        <MEmptyState
          icon="keyRound"
          title={t('swap.phrase.none')}
          description={t('swap.phrase.noneDescription')}
        />
      </MScreen>
    )

  function handleSaved() {
    if (wallet) setWallet({ ...wallet, backedUp: true })
    haptics.success()
    router.back()
  }

  function handleFailed(reason: 'wrong' | 'left') {
    if (reason === 'wrong') haptics.error()
    setStep(reason === 'wrong' ? 'wrong' : 'read')
  }

  if (step === 'check')
    return (
      <SwapPhraseCheck
        words={words}
        onPassed={handleSaved}
        onFailed={handleFailed}
      />
    )

  return (
    <MScreen
      title={t('swap.phrase.title')}
      footer={
        wallet?.backedUp ? undefined : (
          <MButton
            text={t('swap.phrase.saved')}
            onPress={() => setStep('check')}
          />
        )
      }
    >
      {step === 'wrong' && (
        <MNotice
          icon="triangleAlert"
          tone="danger"
          text={t('swap.phrase.wrong')}
        />
      )}
      <MText color="muted">{t('swap.phrase.description')}</MText>
      <View style={styles.words}>
        {words.map((word, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- a word can repeat, and they never move
          <View key={index} accessible style={styles.word}>
            <MText size="caption" color="muted" tabular style={styles.number}>
              {index + 1}
            </MText>
            <MText weight="semibold">{isProtected ? word : ''}</MText>
          </View>
        ))}
      </View>
      <MNotice
        icon="triangleAlert"
        tone="danger"
        text={t('swap.phrase.warning')}
      />
      {isProtected && oldPhrases.length > 0 && (
        <MCard title={t('swap.phrase.old')} list>
          {oldPhrases.map((phrase) => (
            <MText key={phrase} style={styles.oldPhrase}>
              {phrase}
            </MText>
          ))}
        </MCard>
      )}
    </MScreen>
  )
}

/** The 12 words of the swap wallet, only for who can unlock the app */
export default function SwapPhrase() {
  const t = useT()
  const [accepted, setAccepted] = useState(false)

  return (
    <SwapGate asScreen>
      {accepted ? (
        <Words />
      ) : (
        <MScreen scroll={false}>
          <MIdentityCheck
            title={t('swap.phrase.title')}
            description={t('swap.phrase.locked')}
            onAccepted={() => setAccepted(true)}
          />
        </MScreen>
      )}
    </SwapGate>
  )
}

const styles = StyleSheet.create({
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs
  },
  word: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  },
  number: {
    minWidth: 18
  },
  oldPhrase: {
    paddingVertical: space.sm
  }
})
