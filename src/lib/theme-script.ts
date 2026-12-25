export const THEME_KEY = "keizoku.theme";

/** Runs in <head> before the first paint, so a light theme never flashes dark. mobile/index.html has a copy. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||(t==="system"&&matchMedia("(prefers-color-scheme: light)").matches))document.documentElement.dataset.theme="light"}catch(e){}`;
