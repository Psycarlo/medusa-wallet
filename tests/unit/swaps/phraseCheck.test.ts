import { createPhraseQuestions } from '@/swaps/phraseCheck'

const WORDS =
  'zoo zoo zoo abandon ability able about above absent absorb abstract absurd'.split(
    ' '
  )

describe('phrase check', () => {
  it('should always have the right word among different ones', () => {
    for (let i = 0; i < 200; i++) {
      const questions = createPhraseQuestions(WORDS)
      expect(new Set(questions.map(({ position }) => position)).size).toBe(3)
      for (const { position, options } of questions) {
        expect(options).toContain(WORDS[position - 1])
        // A word that repeats is only once, or two answers would be right
        expect(new Set(options).size).toBe(4)
      }
    }
  })
})
