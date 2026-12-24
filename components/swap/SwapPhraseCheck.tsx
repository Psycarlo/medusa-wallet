import { useState } from 'react'

import MButton from '@/components/MButton'
import MText from '@/components/MText'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import { createPhraseQuestions } from '@/swaps/phraseCheck'

type SwapPhraseCheckProps = {
  words: string[]
  onPassed: () => void
  /** Also when the user goes back to look at the words */
  onFailed: (reason: 'wrong' | 'left') => void
}

/** Asks for some of the words. They are not on this screen on purpose */
export default function SwapPhraseCheck({
  words,
  onPassed,
  onFailed
}: SwapPhraseCheckProps) {
  const t = useT()
  const [questions] = useState(() => createPhraseQuestions(words))
  const [current, setCurrent] = useState(0)
  const { position, options } = questions[current]

  function handleAnswer(word: string) {
    if (word !== words[position - 1]) return onFailed('wrong')
    if (current === questions.length - 1) onPassed()
    else setCurrent(current + 1)
  }

  return (
    <MScreen title={t('swap.phrase.check')} onLeave={() => onFailed('left')}>
      <MText
        size="heading"
        weight="bold"
        center
        accessibilityLiveRegion="polite"
      >
        {t('swap.phrase.question', { position })}
      </MText>
      <MStack gap="sm">
        {options.map((word) => (
          <MButton
            key={`${position}:${word}`}
            text={word}
            variant="secondary"
            onPress={() => handleAnswer(word)}
          />
        ))}
      </MStack>
    </MScreen>
  )
}
