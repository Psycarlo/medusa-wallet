import {
  createPinSetup,
  type PinPurpose,
  pinSetupReducer
} from '@/machines/pinSetup'

function enter(purpose: PinPurpose, pins: string[]) {
  return pins.reduce(
    (state, pin) => pinSetupReducer(state, { type: 'PIN_ENTERED', pin }),
    createPinSetup(purpose)
  )
}

describe('pin setup machine', () => {
  it('should ask for a new pin twice', () => {
    expect(createPinSetup('create').step).toBe('create')
    expect(enter('create', ['1234']).step).toBe('confirm')
    expect(enter('create', ['1234', '1234'])).toEqual({
      step: 'done',
      purpose: 'create',
      newPin: '1234'
    })
  })

  it('should never replace a pin without asking for it', () => {
    expect(createPinSetup('change').step).toBe('verify')
    expect(enter('change', ['1234']).step).toBe('create')
    expect(enter('change', ['1234', '5678', '5678'])).toMatchObject({
      step: 'done',
      newPin: '5678'
    })
  })

  it.each(['disable', 'biometric'] as const)(
    'should only ask for the current pin to %s',
    (purpose) => {
      expect(createPinSetup(purpose).step).toBe('verify')
      expect(enter(purpose, ['1234'])).toEqual({
        step: 'done',
        purpose,
        newPin: null
      })
    }
  )

  it('should start again when the second pin is another one', () => {
    const confirming = enter('create', ['1234'])
    expect(
      pinSetupReducer(confirming, { type: 'PIN_ENTERED', pin: '1235' })
    ).toBe(confirming)
    expect(pinSetupReducer(confirming, { type: 'MISMATCH' })).toEqual({
      step: 'create',
      purpose: 'create',
      mismatch: true
    })
  })

  it('should ignore what is not allowed', () => {
    const creating = createPinSetup('create')
    expect(pinSetupReducer(creating, { type: 'MISMATCH' })).toBe(creating)
    const done = enter('create', ['1234', '1234'])
    expect(pinSetupReducer(done, { type: 'PIN_ENTERED', pin: '1' })).toBe(done)
  })
})
