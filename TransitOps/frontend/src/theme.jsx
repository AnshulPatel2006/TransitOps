import { createContext, useContext } from 'react'

// Single light theme — the VendorSync white/black base is the brand.
const ThemeContext = createContext({ dark: false, toggle: () => {} })

export function ThemeProvider({ children }) {
  document.documentElement.classList.remove('dark')
  return (
    <ThemeContext.Provider value={{ dark: false, toggle: () => {} }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)

// Recharts styling for the white base: near-black primary series, slate chrome,
// status colors (success/warning/danger) only where a series maps to a status.
export function chartColors() {
  return {
    black: '#0F172A',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    muted: '#94A3B8',
    grid: '#E2E8F0',
    axis: '#CBD5E1',
    tick: '#64748B',
    tooltipBg: '#FFFFFF',
    tooltipBorder: '#E2E8F0',
    tooltipInk: '#0F172A',
  }
}
