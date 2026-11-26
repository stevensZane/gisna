export const Logo = ({ size = 32, className = '' }: { size?: number; className?: string }) => (
  <img
    src="/gisna-logo.png"
    width={size}
    height={size}
    className={`block object-contain ${className}`}
    alt="GISNA"
  />
);
