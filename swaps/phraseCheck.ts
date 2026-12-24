type PhraseQuestion = {
  /** Place of the word that is asked for, from 1 */
  position: number
  options: string[]
}

const QUESTIONS = 3
const OPTIONS = 4

function shuffle<T>(items: T[], random: () => number) {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

/** Some words to look for on the paper, to know that they are there */
function createPhraseQuestions(
  words: string[],
  random = Math.random
): PhraseQuestion[] {
  const positions = shuffle([...words.keys()], random).slice(0, QUESTIONS)

  return positions.map((index) => {
    const others = [...new Set(words)].filter((word) => word !== words[index])
    return {
      position: index + 1,
      options: shuffle(
        [words[index], ...shuffle(others, random).slice(0, OPTIONS - 1)],
        random
      )
    }
  })
}

export { createPhraseQuestions }
