import * as Application from 'expo-application'
import { usePathname, useRouter } from 'expo-router'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Linking } from 'react-native'
import { toast } from 'sonner-native'

import { ApiError } from '@/api/http'
import { LATEST_RELEASE_URL } from '@/config/github'
import useLatestRelease from '@/hooks/query/useLatestRelease'
import useUser from '@/hooks/query/useUser'
import usePaymentUpdates from '@/hooks/usePaymentUpdates'
import useT from '@/hooks/useT'
import type { TranslationKey } from '@/locales'
import { isFinished } from '@/machines/swap'
import { useLinkStore } from '@/store/link'
import { useSplashStore } from '@/store/splash'
import { useSwapsStore } from '@/store/swaps'
import { useVersionStore } from '@/store/version'
import { endSession } from '@/utils/session'
import { getSwapStatus } from '@/utils/swap'
import { isGreaterVersion } from '@/utils/version'

/** The server does not accept the token any more */
function useSessionExpiry() {
  const t = useT()
  const { error } = useUser()
  const expired = error instanceof ApiError && error.code === 'unauthorized'
  const handleExpired = useEffectEvent(() => {
    toast.error(t('errors.unauthorized'))
    endSession()
  })

  useEffect(() => {
    if (expired) handleExpired()
  }, [expired])
}

/** Payments opened from other apps, also from before the session */
function useOpenedLinks() {
  const router = useRouter()
  const { destination, clear } = useLinkStore()

  useEffect(() => {
    if (!destination) return
    clear()
    router.push({ pathname: '/pay', params: { destination } })
  }, [destination, clear, router])
}

/** A swap that ended, or that waits for a decision, while on another screen */
function useSwapNotice() {
  const t = useT()
  const router = useRouter()
  const pathname = usePathname()
  const swap = useSwapsStore((state) => state.swaps[0])
  const status =
    swap && (isFinished(swap) || swap.problem ? getSwapStatus(swap) : null)

  // Only news: not what had happened already when the app was opened
  const seen = useRef({ id: swap?.id, status })
  const notify = useEffectEvent((id: string, message: TranslationKey) => {
    if (id === seen.current.id && message === seen.current.status) return
    seen.current = { id, status: message }
    if (pathname === `/swap/${id}`) return
    const show = message === 'swap.status.done' ? toast.success : toast.error
    show(t(message), {
      description: t('swap.title'),
      action: {
        label: t('swap.open'),
        onClick: () =>
          router.navigate({ pathname: '/swap/[id]', params: { id } })
      }
    })
  })

  const id = swap?.id
  useEffect(() => {
    if (id && status) notify(id, status)
  }, [id, status])
}

/** Says once that there is a new version */
function useUpdateNotice() {
  const t = useT()
  const splashGone = useSplashStore((state) => state.gone)
  const { data: latest } = useLatestRelease()
  const { dismissedVersions, addDismissedVersion } = useVersionStore()
  const current = Application.nativeApplicationVersion ?? ''

  const isNews =
    !!latest &&
    isGreaterVersion(latest, current) &&
    !dismissedVersions.includes(latest)

  const notify = useEffectEvent((version: string) => {
    addDismissedVersion(version)
    toast.info(t('newRelease', { version }), {
      duration: 10_000,
      action: {
        label: t('download'),
        onClick: () => Linking.openURL(LATEST_RELEASE_URL)
      }
    })
  })

  useEffect(() => {
    if (splashGone && isNews) notify(latest)
  }, [splashGone, isNews, latest])
}

/** What runs for as long as there is an unlocked session, on every screen */
export default function SessionServices() {
  usePaymentUpdates()
  useSessionExpiry()
  useOpenedLinks()
  useSwapNotice()
  useUpdateNotice()
  return null
}
