"use client";

import { useState, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  parseAppearance,
  readAppearance,
  saveAppearance,
  subscribeToAppearance,
  type ThemePreference,
} from "@/lib/pwa/appearance";

const themes: { id: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { id: "system", label: "System", Icon: Monitor },
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
];

export function AppearanceSettings() {
  const preference = parseAppearance(
    useSyncExternalStore(subscribeToAppearance, readAppearance, () => "")
  );
  const [saveFailed, setSaveFailed] = useState(false);

  function update(changes: Partial<typeof preference>) {
    setSaveFailed(!saveAppearance({ ...preference, ...changes }));
  }

  return (
    <section
      aria-labelledby="appearance-heading"
      className="cp-panel flex flex-col gap-4 p-5"
    >
      <div>
        <h2 id="appearance-heading" className="text-title-md text-on-surface">
          Appearance
        </h2>
        <p className="text-body-sm text-on-surface-muted">
          Choose your preferred theme and surface transparency on this device.
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-label-md text-on-surface">Color theme</legend>
        <div className="grid grid-cols-3 gap-2">
          {themes.map(({ id, label, Icon }) => {
            const active = preference.theme === id;
            return (
              <label
                key={id}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm border px-3 text-label-md transition-colors focus-within:ring-2 focus-within:ring-focus focus-within:ring-offset-1 ${
                  active
                    ? "cp-selected"
                    : "border-outline-control bg-surface text-on-surface-muted hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <input
                  type="radio"
                  name="color-theme"
                  value={id}
                  checked={active}
                  onChange={() => update({ theme: id })}
                  className="sr-only"
                />
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 border-t border-outline pt-3.5">
        <span>
          <span className="block text-label-md text-on-surface">Reduce transparency</span>
          <span className="block text-body-sm text-on-surface-muted">
            Use solid navigation and filter surfaces on this device.
          </span>
        </span>
        <input
          type="checkbox"
          checked={preference.reduceTransparency}
          onChange={(event) => update({ reduceTransparency: event.target.checked })}
          className="size-5 shrink-0 accent-primary"
        />
      </label>

      {saveFailed && (
        <p role="alert" className="text-body-sm text-status-cancelled-text">
          This browser could not save your appearance preference.
        </p>
      )}
    </section>
  );
}
