/** The app's mark: four books in four colours. The icons in public/ are drawn from it. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden style={{ display: "block", flexShrink: 0 }}>
      <rect width="16" height="16" rx="5" fill="#DCD0B8" />
      <rect x="18" width="16" height="16" rx="5" fill="#AAB5A6" />
      <rect y="18" width="16" height="16" rx="5" fill="#B3A9A1" />
      <rect x="18" y="18" width="16" height="16" rx="5" fill="#C9B4A1" />
    </svg>
  );
}
