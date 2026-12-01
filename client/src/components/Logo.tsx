export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#logo-bg)" />
      <path d="M20 8.5 31 14.5v11L20 31.5 9 25.5v-11z" fill="none" stroke="#ecfdf5" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M9 14.5 20 20.5l11-6M20 20.5v11" fill="none" stroke="#ecfdf5" strokeWidth="2.2" strokeLinejoin="round" opacity=".55" />
      <path d="m14.5 11.5 5.5 3 9-5" fill="none" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Logo />
      <span>
        RIL <span className="wordmark-accent">Stock</span>
      </span>
    </span>
  );
}
