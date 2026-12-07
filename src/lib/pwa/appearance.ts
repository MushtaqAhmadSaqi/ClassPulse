export type ThemePreference = "system" | "light" | "dark";

const storageKey = "classpulse-appearance";
const changeEvent = "classpulse-appearance-change";

// Apply saved preferences before the first paint, including on the offline page.
export const appearanceBootstrap = `(() => {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    let preference;
    try {
      preference = JSON.parse(localStorage.getItem("${storageKey}") || "{}") || {};
    } catch {
      preference = {};
    }
    const theme = preference.theme === "light" || preference.theme === "dark"
      ? preference.theme : media.matches ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.toggleAttribute("data-reduce-transparency", preference.reduceTransparency === true);
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", apply);
  window.addEventListener("${changeEvent}", apply);
})();`;

export function subscribeToAppearance(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function readAppearance() {
  try {
    return localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

export function parseAppearance(value: string): {
  theme: ThemePreference;
  reduceTransparency: boolean;
} {
  try {
    const preference = JSON.parse(value) ?? {};
    return {
      theme: preference.theme === "light" || preference.theme === "dark" ? preference.theme : "system",
      reduceTransparency: preference.reduceTransparency === true,
    };
  } catch {
    return { theme: "system", reduceTransparency: false };
  }
}

export function saveAppearance(preference: ReturnType<typeof parseAppearance>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(preference));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(changeEvent));
  return true;
}
