import { colors } from '@/config/colors';

export const Logo = ({ size = 32 }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="GISNA">
    <defs><mask id="gisna-flap"><rect width="100" height="100" fill="#fff" /><polyline points="14,15 50,38 86,15" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></mask></defs>
    <path mask="url(#gisna-flap)" fill={colors.baobab.DEFAULT} d="M22 8H78Q84 8 84 14V46C84 68 68 85 50 95C32 85 16 68 16 46V14Q16 8 22 8Z" />
    <path fill={colors.teranga.DEFAULT} d="M50 84C50 84 36 71 36 60A14 14 0 0 1 64 60C64 71 50 84 50 84Z" />
    <circle cx="50" cy="60" r="5.5" fill={colors.baobab.DEFAULT} />
  </svg>
);
