export function nowIso(): string {
  return new Date().toISOString();
}

export function addMinutesIso(minutes: number, base = new Date()): string {
  return new Date(base.getTime() + minutes * 60_000).toISOString();
}

export function isExpired(iso: string | null, now = new Date()): boolean {
  if (!iso) {
    return true;
  }

  return new Date(iso).getTime() <= now.getTime();
}
