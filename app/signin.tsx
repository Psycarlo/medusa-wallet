import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'

import lnbits from '@/api/lnbits'
import MTextInput from '@/components/MTextInput'
import useT from '@/hooks/useT'
import MAuthScreen from '@/layouts/MAuthScreen'
import { useAuthStore } from '@/store/auth'
import { getErrorKey } from '@/utils/errors'

export default function Signin() {
  const t = useT()
  const router = useRouter()
  const signIn = useAuthStore((state) => state.signIn)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const passwordRef = useRef<TextInputInstance>(null)

  const login = useMutation({
    mutationFn: () => lnbits.login(identifier.trim(), password),
    // The root layout opens the wallet
    onSuccess: signIn
  })

  const canSubmit = !!identifier.trim() && !!password

  const problem = login.isError ? getErrorKey(login.error) : undefined
  const isWrong = problem === 'errors.credentials'

  /** The problem was about what is being changed */
  function forgetProblem() {
    if (login.isError) login.reset()
  }

  function edit(setValue: (text: string) => void) {
    return (text: string) => {
      setValue(text)
      forgetProblem()
    }
  }

  return (
    <MAuthScreen
      title={[t('signinTitle1'), t('signinTitle2')]}
      description={t('signinDescription')}
      problem={problem && !isWrong ? t(problem) : undefined}
      onServerChange={forgetProblem}
      submit={{
        text: t('signIn'),
        disabled: !canSubmit,
        loading: login.isPending,
        onPress: () => login.mutate()
      }}
      other={{
        question: t('dontHaveAnAccount'),
        text: t('signUp'),
        onPress: () => router.replace('/signup')
      }}
    >
      <MTextInput
        label={t('identifier')}
        value={identifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        returnKeyType="next"
        submitBehavior="submit"
        onChangeText={edit(setIdentifier)}
        onSubmitEditing={() => passwordRef.current?.focus()}
        invalid={isWrong}
      />
      <MTextInput
        ref={passwordRef}
        label={t('password')}
        value={password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onChangeText={edit(setPassword)}
        onSubmitEditing={() => canSubmit && login.mutate()}
        invalid={isWrong}
        hint={isWrong ? t('errors.credentials') : undefined}
      />
    </MAuthScreen>
  )
}
