const pad = (n: number) => String(n).padStart(2, '0');

// Display: "14 Dec 2026, 10:14". Fixed English format, shown in the browser's time zone
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// ISO (UTC) -> value for a datetime-local input, in local time
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Local value from a datetime-local input -> ISO (UTC)
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}
