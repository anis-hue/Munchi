// Shared colours and spacing so every Munchi screen looks consistent.
// The palette is the homepage's: Munchi red on warm white, with soft neutrals.
// Change a colour here, not in a screen.
export const colors = {
  primary: '#B9362B', // Munchi red
  primaryDark: '#8D2A21',
  primarySoft: '#FCE9DC', // selected chips, highlight boxes
  background: '#FCFAF6',
  surface: '#FFFFFF',
  text: '#292421',
  textMuted: '#655850',
  border: '#EBE1D6',
  error: '#B91C1C',
  errorBg: '#FEE2E2',
  success: '#3F6135',
  successBg: '#E6EFE0',
  info: '#655850',
  infoBg: '#F3EEE7',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

// Rounded corners, from small chips to large cards.
export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
};

// Soft card shadows. `boxShadow` works on iOS, Android and web in React Native 0.76+.
export const shadow = {
  card: { boxShadow: '0px 2px 10px rgba(41, 36, 33, 0.07)' },
  raised: { boxShadow: '0px 6px 20px rgba(185, 54, 43, 0.16)' },
};

// Tinted colours for icons and highlight cards. Brand, rose and sand are the
// decorative ones; green, amber and red carry meaning (good, waiting, problem).
export const tints = {
  brand: { bg: '#FCE9DC', fg: '#A32E24' },
  rose: { bg: '#F8E1DE', fg: '#8D2A21' },
  sand: { bg: '#F3EEE7', fg: '#655850' },
  green: { bg: '#E6EFE0', fg: '#3F6135' },
  amber: { bg: '#FBEFD0', fg: '#7A4F0E' },
  red: { bg: '#FEE2E2', fg: '#B91C1C' },
  grey: { bg: '#EFECE8', fg: '#4A443F' },
};
