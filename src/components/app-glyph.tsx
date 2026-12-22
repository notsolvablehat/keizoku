import { isKnownApp } from "@/lib/apps";

/**
 * An app's icon. The Android plugin (V2) will hand over the real icon from the phone; until then the
 * common apps are drawn here and anything else gets a letter tile.
 */
export function AppGlyph({ app, size = 36, muted = false }: { app: string; size?: number; muted?: boolean }) {
  const style = { width: size, height: size, filter: muted ? "grayscale(1) brightness(0.55)" : undefined };
  if (!isKnownApp(app)) {
    return (
      <span style={{ ...style, fontSize: size * 0.42 }} className="grid flex-none place-items-center rounded-[28%] bg-(--surface-muted) font-bold text-(--foreground)" aria-hidden="true">
        {app.trim().charAt(0).toUpperCase() || "?"}
      </span>
    );
  }
  return (
    <svg style={style} className="flex-none" viewBox="0 0 40 40" role="img" aria-label={`${app} icon`}>
      {app === "Instagram" && (
        <>
          <defs>
            <linearGradient id="kz-ig" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#FEDA75" /><stop offset="0.3" stopColor="#FA7E1E" /><stop offset="0.6" stopColor="#D62976" /><stop offset="1" stopColor="#4F5BD5" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" rx="11" fill="url(#kz-ig)" />
          <rect x="10" y="10" width="20" height="20" rx="6" fill="none" stroke="#fff" strokeWidth="2.4" />
          <circle cx="20" cy="20" r="4.6" fill="none" stroke="#fff" strokeWidth="2.4" />
          <circle cx="25.6" cy="14.4" r="1.4" fill="#fff" />
        </>
      )}
      {app === "YouTube" && (
        <>
          <rect width="40" height="40" rx="11" fill="#fff" />
          <rect x="7" y="11.5" width="26" height="17" rx="5" fill="#FF0033" />
          <path d="M17.5 16v8l7-4z" fill="#fff" />
        </>
      )}
      {app === "X" && (
        <>
          <rect width="40" height="40" rx="11" fill="#000" />
          <rect x="0.5" y="0.5" width="39" height="39" rx="10.5" fill="none" stroke="#3A3A36" />
          <path d="M12 11h4.6l11.4 18h-4.6z" fill="#fff" />
          <path d="M26.6 11h2.2l-7.3 8.3-1.2-1.8zM18.4 21.8l1.2 1.8-6.1 6.4h-2.2z" fill="#fff" />
        </>
      )}
      {app === "Reddit" && (
        <>
          <rect width="40" height="40" rx="11" fill="#FF4500" />
          <ellipse cx="20" cy="23" rx="10" ry="7" fill="#fff" />
          <circle cx="16.4" cy="22.4" r="1.6" fill="#FF4500" /><circle cx="23.6" cy="22.4" r="1.6" fill="#FF4500" />
          <path d="M16.5 26q3.5 2 7 0" fill="none" stroke="#FF4500" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="27" cy="11.5" r="2" fill="#fff" /><path d="M20 16l2-5 5 .5" fill="none" stroke="#fff" strokeWidth="1.4" />
        </>
      )}
      {app === "WhatsApp" && (
        <>
          <rect width="40" height="40" rx="11" fill="#25D366" />
          <path d="M20 9.5a10.5 10.5 0 0 0-9 15.9L9.6 30.4l5.2-1.4A10.5 10.5 0 1 0 20 9.5z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16.2 15.6c.4-.6 1.1-.5 1.3 0l.8 1.9c.1.3 0 .6-.2.8l-.6.7c.7 1.4 1.8 2.5 3.2 3.2l.7-.6c.2-.2.5-.3.8-.2l1.9.8c.5.2.6.9 0 1.3-.9.8-2.2 1-3.3.5a9.6 9.6 0 0 1-5.1-5.1c-.5-1.1-.3-2.4.5-3.3z" fill="#fff" />
        </>
      )}
      {app === "Snapchat" && (
        <>
          <rect width="40" height="40" rx="11" fill="#FFFC00" />
          <path d="M20 9.5c3.8 0 6 2.8 6 6.2v2.6l1.9-.6c.6 0 .9.7.4 1.1l-2 1.2c.8 2.2 2.4 3.7 4.2 4.2.4.1.4.7 0 .9l-2.1.7-.4 1.4-2.2-.2c-1.2.1-2.2 1.5-5.8 1.5s-4.6-1.4-5.8-1.5l-2.2.2-.4-1.4-2.1-.7c-.4-.2-.4-.8 0-.9 1.8-.5 3.4-2 4.2-4.2l-2-1.2c-.5-.4-.2-1.1.4-1.1l1.9.6v-2.6c0-3.4 2.2-6.2 6-6.2z" fill="#fff" stroke="#141414" strokeWidth="1.4" strokeLinejoin="round" />
        </>
      )}
      {app === "Chrome" && (
        <>
          <rect width="40" height="40" rx="11" fill="#fff" />
          <circle cx="20" cy="20" r="9" fill="none" stroke="#EA4335" strokeWidth="6" strokeDasharray="18.85 56.55" transform="rotate(-150 20 20)" />
          <circle cx="20" cy="20" r="9" fill="none" stroke="#FBBC04" strokeWidth="6" strokeDasharray="18.85 56.55" transform="rotate(-30 20 20)" />
          <circle cx="20" cy="20" r="9" fill="none" stroke="#34A853" strokeWidth="6" strokeDasharray="18.85 56.55" transform="rotate(90 20 20)" />
          <circle cx="20" cy="20" r="5" fill="#4285F4" stroke="#fff" strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
}
