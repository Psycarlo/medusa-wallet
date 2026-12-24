import { Linking } from 'react-native'

import MCard from '@/components/MCard'
import MCopyRow from '@/components/MCopyRow'
import MListItem from '@/components/MListItem'
import useT from '@/hooks/useT'
import type { SuccessAction } from '@/types/lnurl'

/** What the recipient says once it is paid. It can be a code or a ticket */
export default function PayMessage({ message, url }: SuccessAction) {
  const t = useT()

  return (
    <MCard title={t('messageFromRecipient')} list>
      {!!message && <MCopyRow label={t('message')} value={message} full />}
      {!!url && (
        <MListItem
          icon="externalLink"
          title={t('openLink')}
          subtitle={url}
          onPress={() => Linking.openURL(url)}
        />
      )}
    </MCard>
  )
}
