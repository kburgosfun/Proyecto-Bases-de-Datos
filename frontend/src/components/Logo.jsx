// Logo de GastroStock: una campana de servir (gastronomía) sobre barras
// (inventario/dashboard). SVG propio, sin dependencias externas.
export default function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="GastroStock">
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#2563eb" />
      {/* Campana de servir */}
      <path d="M12 30c0-7 5.4-12 12-12s12 5 12 12H12z" fill="#fff" />
      <rect x="10" y="30" width="28" height="3.2" rx="1.6" fill="#fff" />
      <circle cx="24" cy="15.5" r="2.4" fill="#fff" />
      {/* Barras de inventario (dashboard) */}
      <rect x="17" y="24" width="3" height="4" rx="1" fill="#2563eb" />
      <rect x="22.5" y="21.5" width="3" height="6.5" rx="1" fill="#1d4ed8" />
      <rect x="28" y="23" width="3" height="5" rx="1" fill="#2563eb" />
    </svg>
  );
}