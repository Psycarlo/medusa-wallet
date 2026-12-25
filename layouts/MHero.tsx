import MText from '@/components/MText'

import MStack from './MStack'

type MHeroProps = {
  /** Two lines, the second one in orange */
  title: [string, string]
  description: string
}

export default function MHero({ title, description }: MHeroProps) {
  return (
    <MStack gap="sm">
      <MText accessibilityRole="header" size="heading" weight="bold" center>
        {title[0]}
        {'\n'}
        <MText size="heading" weight="bold" color="bitcoin">
          {title[1]}
        </MText>
      </MText>
      <MText color="muted" center>
        {description}
      </MText>
    </MStack>
  )
}
