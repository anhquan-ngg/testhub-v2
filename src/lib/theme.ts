export const THEME_STORAGE_KEY = "testhub-theme";

// Run in the document head before theme-dependent markup can paint.
export const THEME_BOOTSTRAP = `(()=>{let mode='light';try{const key=${JSON.stringify(THEME_STORAGE_KEY)};const saved=localStorage.getItem(key);if(saved==='light'||saved==='dark'||saved==='system')mode=saved;else if(saved!==null)localStorage.removeItem(key)}catch{}const resolved=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;const root=document.documentElement;root.classList.add(resolved);root.style.colorScheme=resolved})()`;
