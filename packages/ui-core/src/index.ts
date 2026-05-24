// Cross-platform design tokens shared between web (Tailwind) and mobile (React Native).
export const tokens = {
  color: {
    primary: '#4f46e5',
    primaryFg: '#ffffff',
    bg: '#ffffff',
    fg: '#0f172a',
    muted: '#64748b',
    border: '#e2e8f0',
    success: '#16a34a',
    warning: '#f59e0b',
    danger: '#dc2626',
  },
  radius: { sm: 6, md: 10, lg: 16 },
  space: [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const,
  font: {
    family: { sans: 'Inter, system-ui, -apple-system, sans-serif' },
    size: { xs: 12, sm: 13, md: 14, lg: 16, xl: 20, '2xl': 24, '3xl': 32 },
  },
} as const;

export type Tokens = typeof tokens;
