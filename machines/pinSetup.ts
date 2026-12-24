/**
 * PIN screen state machine: what is being asked for, for each purpose.
 *
 *   verify ──PIN_ENTERED──▶ create ──PIN_ENTERED──▶ confirm ──PIN_ENTERED──▶ done
 *                             ▲                        │
 *                             └────────MISMATCH────────┘
 *   verify ──PIN_ENTERED──▶ done   (disable and biometric)
 *
 * - `verify`: the current PIN. Skipped when there is none.
 * - `create`: a new PIN.
 * - `confirm`: the new PIN again.
 * - `done`: the purpose can be carried out.
 *
 * The PIN being created only lives here: it is never stored until confirmed.
 */
type PinPurpose = 'create' | 'change' | 'disable' | 'biometric'

type PinSetupState =
  | { step: 'verify'; purpose: PinPurpose }
  | { step: 'create'; purpose: PinPurpose; mismatch: boolean }
  | { step: 'confirm'; purpose: PinPurpose; newPin: string }
  | { step: 'done'; purpose: PinPurpose; newPin: string | null }

type PinSetupEvent =
  /** Already checked by the screen when it is the current one */
  { type: 'PIN_ENTERED'; pin: string } | { type: 'MISMATCH' }

function createPinSetup(purpose: PinPurpose): PinSetupState {
  return purpose === 'create'
    ? { step: 'create', purpose, mismatch: false }
    : { step: 'verify', purpose }
}

function pinSetupReducer(
  state: PinSetupState,
  event: PinSetupEvent
): PinSetupState {
  const { purpose } = state

  if (event.type === 'MISMATCH')
    return state.step === 'confirm'
      ? { step: 'create', purpose, mismatch: true }
      : state

  switch (state.step) {
    case 'verify':
      return purpose === 'change'
        ? { step: 'create', purpose, mismatch: false }
        : { step: 'done', purpose, newPin: null }
    case 'create':
      return { step: 'confirm', purpose, newPin: event.pin }
    case 'confirm':
      if (event.pin !== state.newPin) return state
      return { step: 'done', purpose, newPin: state.newPin }
    case 'done':
      return state
  }
}

export type { PinPurpose, PinSetupState }
export { createPinSetup, pinSetupReducer }
