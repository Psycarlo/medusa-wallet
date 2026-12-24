import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'

import lnbits from '@/api/lnbits'
import MTextInput from '@/components/MTextInput'
import { PASSWORD_LENGTH, USERNAME_LENGTH } from '@/config/lnbits'
import useT from '@/hooks/useT'
import MAuthScreen from '@/layouts/MAuthScreen'
import { useAuthStore } from '@/store/auth'
import { getErrorKey } from '@/utils/errors'

export default function Signup() {
  const t = useT()
  const router = useRouter()
  const signIn = useAuthStore((state) => state.signIn)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const emailRef = useRef<TextInputInstance>(null)
  const passwordRef = useRef<TextInputInstance>(null)

  const register = useMutation({
    mutationFn: () => lnbits.register(username.trim(), email.trim(), password),
    // The root layout opens the wallet
    onSuccess: signIn
  })

  const canSubmit =
    username.trim().length >= USERNAME_LENGTH.min &&
    password.length >= PASSWORD_LENGTH.min

  // Each problem goes under its input, and the ones of the server apart
  const problem = register.isError ? getErrorKey(register.error) : undefined
  const usernameProblem = problem?.startsWith('errors.username')
  const emailProblem = problem?.startsWith('errors.email')

  /** The problem was about what is being changed */
  function forgetProblem() {
    if (register.isError) register.reset()
  }

  function edit(setValue: (text: string) => void) {
    return (text: string) => {
      setValue(text)
      forgetProblem()
    }
  }

  return (
    <MAuthScreen
      title={[t('signupTitle1'), t('signupTitle2')]}
      description={t('signupDescription')}
      problem={
        problem && !usernameProblem && !emailProblem ? t(problem) : undefined
      }
      onServerChange={forgetProblem}
      submit={{
        text: t('signUp'),
        disabled: !canSubmit,
        loading: register.isPending,
        onPress: () => register.mutate()
      }}
      other={{
        question: t('alreadyHaveAnAccount'),
        text: t('signIn'),
        onPress: () => router.replace('/signin')
      }}
    >
      <MTextInput
        label={t('username')}
        value={username}
        maxLength={USERNAME_LENGTH.max}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        returnKeyType="next"
        submitBehavior="submit"
        onChangeText={edit(setUsername)}
        onSubmitEditing={() => emailRef.current?.focus()}
        invalid={usernameProblem}
        hint={usernameProblem && problem ? t(problem) : undefined}
      />
      <MTextInput
        ref={emailRef}
        label={t('emailOptional')}
        value={email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onChangeText={edit(setEmail)}
        onSubmitEditing={() => passwordRef.current?.focus()}
        invalid={emailProblem}
        hint={t(emailProblem && problem ? problem : 'emailHint')}
      />
      <MTextInput
        ref={passwordRef}
        label={t('password')}
        value={password}
        secureTextEntry
        maxLength={PASSWORD_LENGTH.max}
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="go"
        onChangeText={edit(setPassword)}
        onSubmitEditing={() => canSubmit && register.mutate()}
        hint={t('passwordHint', { count: PASSWORD_LENGTH.min })}
      />
    </MAuthScreen>
  )
}
