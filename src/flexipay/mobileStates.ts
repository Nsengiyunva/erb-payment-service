// Equivalent of payments/flexipay/mobile_states.py
export const MobileStates = {
  INITIATED: 'initiated',
  FAILED:    'failed',
  COMPLETED: 'completed',
} as const;

export type MobileState = typeof MobileStates[keyof typeof MobileStates];
