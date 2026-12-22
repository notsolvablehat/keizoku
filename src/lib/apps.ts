/** Apps people most often want a quota for. The icon is drawn by <AppGlyph>; anything else gets a letter tile. */
export const KNOWN_APPS = ["Instagram", "YouTube", "X", "Reddit", "WhatsApp", "Snapchat", "Chrome"] as const;
export type KnownApp = (typeof KNOWN_APPS)[number];

export const isKnownApp = (name: string): name is KnownApp => (KNOWN_APPS as readonly string[]).includes(name);
