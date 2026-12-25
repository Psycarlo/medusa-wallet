import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import MButton from '@/components/MButton'
import useT from '@/hooks/useT'
import MHero from '@/layouts/MHero'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import { space } from '@/styles'

export default function Intro() {
  const t = useT()
  const router = useRouter()

  return (
    <MScreen
      leave="none"
      footer={
        <MStack gap="xs">
          <MButton
            text={t('createAccount')}
            onPress={() => router.navigate('/signup')}
          />
          <MButton
            variant="ghost"
            text={t('haveAccount')}
            onPress={() => router.navigate('/signin')}
          />
        </MStack>
      }
    >
      <View style={styles.content}>
        <Image
          source={require('@/assets/images/medusa-logo-large.png')}
          style={styles.logo}
        />
        <MHero
          title={[t('introTitle1'), t('introTitle2')]}
          description={t('introDescription')}
        />
      </View>
    </MScreen>
  )
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xl
  },
  logo: {
    width: 200,
    height: 200
  }
})
