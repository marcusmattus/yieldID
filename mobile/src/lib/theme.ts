/** YieldForge tokens (app/styles/tokens.css, dark theme) as React Native values. */
export const color = {
  bg: '#0e1512',
  surface: '#17221d',
  sunken: '#0a100e',
  border: '#243029',
  borderStrong: '#6f8276',
  ink: '#edefe9',
  ink2: '#b7c2b6',
  muted: '#8a988b',
  ember: '#f2762e',
  emberHover: '#ffa066',
  onEmber: '#14201a',
  teal: '#3cc9b0',
  onTeal: '#0b1714',
  amber: '#e8c547',
  success: '#a9e9c4',
  danger: '#f4566f',
  info: '#86b9ee',
  live: '#3cc9b0',
  sample: '#f2762e',
  unverified: '#bfae7e',
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const radius = { sm: 10, md: 14, lg: 16, pill: 999 } as const;
export const touchMin = 44;

export const font = {
  mono: 'Menlo',
} as const;
