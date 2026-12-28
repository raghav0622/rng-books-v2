/**
 * The arrow of a box with choices. Drawn here because the app's icons take
 * their sizes from the theme, and the theme needs this one.
 */
export const Arrow = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden focusable="false">
    <path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z" />
  </svg>
);
