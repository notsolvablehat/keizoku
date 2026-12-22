/** Shared by the website and app versions of @/data/device. */
export type PhoneApp = { package: string; name: string; icon: string; system: boolean };
export type UsageAccess = "granted" | "off" | "unsupported";
