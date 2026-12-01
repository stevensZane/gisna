import type { Config } from 'tailwindcss';
import { colors } from './src/config/colors';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors,
      boxShadow: { scan: `0 0 14px ${colors.teranga.DEFAULT}` },
      fontFamily: { sans: ['Inter', 'SF Pro Text', 'Segoe UI', 'system-ui', 'sans-serif'] },
      keyframes: {
        scan: { '0%,100%': { top: '10%' }, '50%': { top: '88%' } },
        fade: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        bars: { '0%,100%': { transform: 'scaleY(.35)' }, '50%': { transform: 'scaleY(1)' } },
      },
      animation: { scan: 'scan 1.9s ease-in-out infinite', fade: 'fade .25s ease-out both', bars: 'bars .9s ease-in-out infinite' },
    },
  },
} satisfies Config;
