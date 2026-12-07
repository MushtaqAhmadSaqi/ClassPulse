"use client";

import { useState, useSyncExternalStore } from "react";
import {
  parseAppearance,
  readAppearance,
  saveAppearance,
  subscribeToAppearance,
  type ThemePreference,
} from "@/lib/pwa/appearance";

const themes: ThemePreference[] = ["system", "light", "dark"];

export function AppearanceSettings() {
  const preference = parseAppearance(
    useSyncExternalStore(subscribeToAppearance, readAppearance, () => "")
  );
  const [saveFailed, setSaveFailed] = useState(false);

  function update(changes: Partial<typeof preference>) {
    setSaveFailed(!saveAppearance({ ...preference, ...changes }));
  }

  return (
    <section aria-labelledby="appearance-heading" className="flex flex-col gap-3 rounded-md border border-outline bg-surface p-5">
      <h2 id="appearance-heading" className="text-title-md">Appearance</h2>
      <fieldset>
        <legend className="mb-1.5 text-label-md">Color theme</legend>
        <div className="flex flex-wrap gap-2">
          {themes.map((theme) => (
            <label key={theme} className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border px-3 text-label-md capitalize ${preference.theme === theme ? "cp-selected" : "border-outline-control"}`}>
              <input
                type="radio"
                name="color-theme"
                value={theme}
                checked={preference.theme === theme}
                onChange={() => update({ theme })}
                className="accent-primary"
              />
              {theme}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 border-t border-outline pt-3">
        <input
          type="checkbox"
          checked={preference.reduceTransparency}
          onChange={(event) => update({ reduceTransparency: event.target.checked })}
          className="size-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block text-label-md">Reduce transparency</span>
          <span className="block text-body-sm text-on-surface-muted">Use solid navigation and filter surfaces on this device.</span>
        </span>
      </label>
      {saveFailed && <p role="alert" className="text-body-sm text-status-cancelled-text">This browser could not save your appearance preference.</p>}
    </section>
  );
}
