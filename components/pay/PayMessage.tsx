import { Linking } from 'react-native'

import MCard from '@/components/MCard'
import MCopyRow from '@/components/MCopyRow'
import MIcon from '@/components/MIcon'
import MListItem from '@/components/MListItem'
import useT from '@/hooks/useT'
import { Colors } from '@/styles'
import type { SuccessAction } from '@/types/lnurl'

/** What the recipient says once it is paid. It can be a code or a ticket */
export default function PayMessage({ message, url }: SuccessAction) {
  const t = useT()

  return (
    <MCard title={t('messageFromRecipient')} list>
      {!!message && <MCopyRow label={t('message')} value={message} full />}
      {!!url && (
        <MListItem
          title={t('openLink')}
          subtitle={url}
          trailing={
            <MIcon name="externalLink" size={18} color={Colors.muted} />
          }
          onPress={() => Linking.openURL(url)}
        />
      )}
    </MCard>
  )
}
