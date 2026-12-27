import type { Settings } from "./types";

export const reminderDefaults = {
  enabled: true,
  hour: 10,
  everyDays: 1,
  albumNotice: true,
};
export const reminderSettings = (s: { settings: Settings[] }) => ({
  ...reminderDefaults,
  ...s.settings[0]?.reminders,
});
