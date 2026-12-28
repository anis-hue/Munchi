// Shared colours and spacing so every Munchi screen looks consistent.
export const colors = {
  primary: '#EA580C', // Munchi orange
  primaryDark: '#C2410C',
  background: '#FFF7ED',
  surface: '#FFFFFF',
  text: '#1F2937',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  error: '#B91C1C',
  errorBg: '#FEE2E2',
  success: '#15803D',
  successBg: '#DCFCE7',
  info: '#1D4ED8',
  infoBg: '#DBEAFE',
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
  card: { boxShadow: '0px 2px 10px rgba(31, 41, 55, 0.07)' },
  raised: { boxShadow: '0px 6px 20px rgba(234, 88, 12, 0.14)' },
};

// Tinted colours for icons and highlight cards.
export const tints = {
  orange: { bg: '#FFEDD5', fg: '#C2410C' },
  green: { bg: '#DCFCE7', fg: '#15803D' },
  blue: { bg: '#DBEAFE', fg: '#1D4ED8' },
  purple: { bg: '#F3E8FF', fg: '#7E22CE' },
  amber: { bg: '#FEF3C7', fg: '#92400E' },
  red: { bg: '#FEE2E2', fg: '#B91C1C' },
  grey: { bg: '#F3F4F6', fg: '#374151' },
};
