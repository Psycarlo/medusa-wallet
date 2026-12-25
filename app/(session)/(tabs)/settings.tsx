import * as Application from 'expo-application'
import { useRouter } from 'expo-router'
import { useRef } from 'react'
import { Linking } from 'react-native'

import MAmountSheet from '@/components/MAmountSheet'
import type { MSheetRef } from '@/components/MBottomSheet'
import MCard from '@/components/MCard'
import MChangingIcon from '@/components/MChangingIcon'
import MConfirmSheet from '@/components/MConfirmSheet'
import MListItem from '@/components/MListItem'
import MNotice from '@/components/MNotice'
import MPressable from '@/components/MPressable'
import MSelectSheet from '@/components/MSelectSheet'
import MSwitch from '@/components/MSwitch'
import MTextSheet from '@/components/MTextSheet'
import {
  bitcoinUnitDictionary,
  type SupportedBitcoinUnits
} from '@/config/bitcoin'
import {
  fiatCurrencyDictionary,
  SUPPORTED_FIAT_CURRENCIES
} from '@/config/fiat'
import { ISSUES_URL, REPOSITORY_URL } from '@/config/github'
import { languageDictionary, type SupportedLanguages } from '@/config/language'
import useChangeServer from '@/hooks/mutation/useChangeServer'
import usePaylink from '@/hooks/query/usePaylink'
import useSwapBalance from '@/hooks/query/useSwapBalance'
import useUser from '@/hooks/query/useUser'
import useAmounts from '@/hooks/useAmounts'
import useBiometrics from '@/hooks/useBiometrics'
import useCopy from '@/hooks/useCopy'
import useT from '@/hooks/useT'
import MTabScreen from '@/layouts/MTabScreen'
import { isBiometricEnabled, isPinEnabled } from '@/machines/appLock'
import type { PinPurpose } from '@/machines/pinSetup'
import { useSettingsStore } from '@/store/settings'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { Colors, space } from '@/styles'
import haptics from '@/utils/haptics'
import { getPaylinkAddress } from '@/utils/medusa'
import { endSession } from '@/utils/session'
import toast from '@/utils/toast'
import { getHost } from '@/utils/url'

/** A balance above which moving some of it makes sense, to start from */
const DEFAULT_REMINDER = 1_000_000

function Address({ address }: { address: string }) {
  const t = useT()
  const { copy, copied } = useCopy()

  return (
    <MListItem
      icon="zap"
      title={t('lightningAddress')}
      subtitle={address}
      accessibilityHint={t('copy')}
      onPress={() => {
        haptics.select()
        copy(address)
      }}
      trailing={
        <MChangingIcon
          icon={{ name: 'copy', color: Colors.muted }}
          other={{ name: 'check', color: Colors.bitcoin }}
          changed={copied}
          size={18}
        />
      }
    />
  )
}

function Account() {
  const t = useT()
  const { data: user } = useUser()
  const { data: paylink } = usePaylink()
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)
  if (!user) return null

  return (
    <MCard title={t('account')} list>
      <MListItem
        icon="contact"
        title={user.username || user.email || t('wallet')}
        subtitle={user.username ? user.email : undefined}
      />
      {paylink && (
        <Address address={getPaylinkAddress(paylink.username, lnbitsUrl)} />
      )}
    </MCard>
  )
}

function Display() {
  const t = useT()
  const settings = useSettingsStore()
  const unitRef = useRef<MSheetRef>(null)
  const currencyRef = useRef<MSheetRef>(null)
  const languageRef = useRef<MSheetRef>(null)

  const { language, bitcoinUnit, fiatCurrency } = settings
  const units = Object.keys(bitcoinUnitDictionary) as SupportedBitcoinUnits[]
  const languages = Object.keys(languageDictionary) as SupportedLanguages[]

  return (
    <>
      <MCard title={t('display')} list>
        <MListItem
          icon="bitcoin"
          title={t('bitcoinUnit')}
          subtitle={bitcoinUnitDictionary[bitcoinUnit]}
          onPress={() => unitRef.current?.present()}
        />
        <MListItem
          icon="coins"
          title={t('currency')}
          subtitle={t(`currencies.${fiatCurrency}`)}
          onPress={() => currencyRef.current?.present()}
        />
        <MListItem
          icon="globe"
          title={t('language')}
          subtitle={languageDictionary[language].name}
          onPress={() => languageRef.current?.present()}
        />
        <MListItem
          icon="eyeOff"
          title={t('hideAmounts')}
          subtitle={t('hideAmountsDescription')}
          checked={settings.hideAmounts}
          onPress={settings.toggleHideAmounts}
        />
        <MListItem
          icon="sliders"
          title={t('smallChanges')}
          subtitle={t('smallChangesDescription')}
          checked={settings.displayLowValuePercentage}
          onPress={settings.toggleLowValuePercentage}
        />
      </MCard>
      <MSelectSheet
        ref={unitRef}
        title={t('bitcoinUnit')}
        options={units.map((id) => ({ id, name: bitcoinUnitDictionary[id] }))}
        selectedId={bitcoinUnit}
        onSelect={settings.setBitcoinUnit}
      />
      <MSelectSheet
        ref={currencyRef}
        title={t('currency')}
        options={SUPPORTED_FIAT_CURRENCIES.map((id) => {
          const { code, symbol } = fiatCurrencyDictionary[id]
          return {
            id,
            name: t(`currencies.${id}`),
            info: `${code} · ${symbol}`
          }
        })}
        selectedId={fiatCurrency}
        onSelect={settings.setFiatCurrency}
      />
      <MSelectSheet
        ref={languageRef}
        title={t('language')}
        options={languages.map((id) => ({
          id,
          name: languageDictionary[id].name
        }))}
        selectedId={language}
        onSelect={settings.setLanguage}
      />
    </>
  )
}

function Security() {
  const t = useT()
  const router = useRouter()
  const { available } = useBiometrics()
  const appLock = useSettingsStore((state) => state.appLock)
  const updateAppLock = useSettingsStore((state) => state.updateAppLock)
  const hasPin = isPinEnabled(appLock)
  const hasBiometric = isBiometricEnabled(appLock)

  function openPin(purpose: PinPurpose) {
    router.navigate({ pathname: '/pin', params: { purpose } })
  }

  return (
    <MCard title={t('security')} list>
      <MListItem
        icon="lock"
        title={t('appPin')}
        subtitle={t('appPinDescription')}
        checked={hasPin}
        onPress={() => openPin(hasPin ? 'disable' : 'create')}
      />
      {hasPin && available && (
        <MListItem
          icon="fingerprint"
          title={t('biometric')}
          checked={hasBiometric}
          onPress={() =>
            hasBiometric
              ? updateAppLock('BIOMETRIC_DISABLED')
              : openPin('biometric')
          }
        />
      )}
      {hasPin && (
        <MListItem
          icon="keyRound"
          title={t('changePin')}
          onPress={() => openPin('change')}
        />
      )}
    </MCard>
  )
}

function Bridge() {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const reminderRef = useRef<MSheetRef>(null)
  const reminder = useSettingsStore((state) => state.balanceReminder)
  const setReminder = useSettingsStore((state) => state.setBalanceReminder)
  const wallet = useSwapsStore((state) => state.wallet)

  return (
    <>
      <MCard title={t('bridge')} list>
        <MListItem
          icon="bell"
          title={t('balanceReminder')}
          subtitle={
            reminder === null
              ? t('balanceReminderDescription')
              : t('balanceReminderAbove', {
                  amount: amounts.withUnit(reminder)
                })
          }
          onPress={() => reminderRef.current?.present()}
          trailing={
            <MPressable
              accessibilityRole="switch"
              accessibilityLabel={t('balanceReminder')}
              accessibilityState={{ checked: reminder !== null }}
              hitSlop={space.sm}
              onPress={() => {
                haptics.select()
                if (reminder === null) reminderRef.current?.present()
                else setReminder(null)
              }}
            >
              <MSwitch value={reminder !== null} />
            </MPressable>
          }
        />
        {wallet && (
          <MListItem
            icon="keyRound"
            title={t('swap.phrase.title')}
            subtitle={
              wallet.backedUp
                ? t('swap.phrase.isSaved')
                : t('swap.phrase.isNotSaved')
            }
            onPress={() => router.navigate('/swap/phrase')}
          />
        )}
        <MListItem
          icon="history"
          title={t('swap.restore.title')}
          subtitle={t('swap.restore.subtitle')}
          onPress={() => router.navigate('/swap/restore')}
        />
      </MCard>
      <MAmountSheet
        ref={reminderRef}
        title={t('balanceReminder')}
        value={reminder ?? DEFAULT_REMINDER}
        onSave={(sats) => {
          reminderRef.current?.dismiss()
          setReminder(sats)
        }}
      />
    </>
  )
}

function Server() {
  const t = useT()
  const serverRef = useRef<MSheetRef>(null)
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)
  const changeServer = useChangeServer()

  return (
    <>
      <MCard title={t('server')} list>
        <MListItem
          icon="server"
          title={t('lnbitsServer')}
          subtitle={getHost(lnbitsUrl)}
          onPress={() => serverRef.current?.present()}
        />
      </MCard>
      <MTextSheet
        ref={serverRef}
        title={t('lnbitsServer')}
        description={t('changeServerDescription')}
        value={lnbitsUrl}
        keyboardType="url"
        autoCapitalize="none"
        validate={(url) => (url.trim() ? undefined : t('errors.required'))}
        loading={changeServer.isPending}
        onSave={(url) =>
          changeServer.mutate(url, {
            onSuccess: (changed) => {
              serverRef.current?.dismiss()
              if (changed) toast.success(t('serverChanged'))
            },
            onError: () => toast.error(t('errors.lnbitsServer'))
          })
        }
      />
    </>
  )
}

function About() {
  const t = useT()
  const version = Application.nativeApplicationVersion

  return (
    <MCard title={t('about')} list>
      <MListItem
        icon="jellyfish"
        title="Medusa Wallet"
        subtitle={version ? t('version', { version }) : undefined}
      />
      <MListItem
        icon="bug"
        title={t('reportBug')}
        onPress={() => Linking.openURL(ISSUES_URL)}
      />
      <MListItem
        icon="externalLink"
        title={t('sourceCode')}
        onPress={() => Linking.openURL(REPOSITORY_URL)}
      />
    </MCard>
  )
}

function SignOut() {
  const t = useT()
  const amounts = useAmounts()
  const sheetRef = useRef<MSheetRef>(null)
  const active = useSwapsStore(getActiveSwap)
  const { data: phone } = useSwapBalance()
  const held = (phone?.held ?? 0) + (phone?.deposited ?? 0)

  return (
    <>
      <MCard list>
        <MListItem
          icon="logout"
          title={t('signOut')}
          danger
          onPress={() => sheetRef.current?.present()}
        />
      </MCard>
      <MConfirmSheet
        ref={sheetRef}
        title={t('signOutQuestion')}
        description={t('signOutDescription')}
        confirm={t('signOut')}
        onConfirm={() => {
          sheetRef.current?.dismiss()
          endSession()
        }}
      >
        {active ? (
          <MNotice icon="hourglass" tone="danger" text={t('signOutWithSwap')} />
        ) : (
          held > 0 && (
            <MNotice
              icon="coins"
              text={t('signOutWithSats', { amount: amounts.withUnit(held) })}
            />
          )
        )}
      </MConfirmSheet>
    </>
  )
}

export default function Settings() {
  const t = useT()

  return (
    <MTabScreen title={t('settings')}>
      <Account />
      <Display />
      <Security />
      <Bridge />
      <Server />
      <About />
      <SignOut />
    </MTabScreen>
  )
}
