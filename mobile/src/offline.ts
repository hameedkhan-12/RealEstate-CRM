// Keeps the last answer of each list on the phone, so agents can still look
// things up at a site without signal. Reading only: changes need a connection.
// Browsers offer this storage only on https (or localhost).
const NAME = 'crm-data';
const MAX_AGE_MS = 24 * 3_600_000;
const SAVED = 'x-saved-at';
export const OFFLINE = 'app:offline';

// Tells the screen how old the data is, or null once it is fresh again.
const tell = (savedAt: number | null) => window.dispatchEvent(new CustomEvent(OFFLINE, { detail: savedAt }));

export const remember = async (path: string, text: string) => {
  tell(null);
  if (!('caches' in window)) return;
  try {
    const headers = { 'content-type': 'application/json', [SAVED]: String(Date.now()) };
    await (await caches.open(NAME)).put(`/api${path}`, new Response(text, { headers }));
  } catch {
    // Storage is full or blocked: the app works, just not offline.
  }
};

export const recall = async (path: string): Promise<{ data: unknown } | null> => {
  if (!('caches' in window)) return null;
  const found = await caches.match(`/api${path}`, { cacheName: NAME }).catch(() => undefined);
  const savedAt = Number(found?.headers.get(SAVED));
  if (!found || Date.now() - savedAt > MAX_AGE_MS) return null;
  tell(savedAt);
  return { data: await found.json() };
};

// Buyer details must not stay on the phone after signing out.
export const forget = async () => {
  tell(null);
  if ('caches' in window) await caches.delete(NAME).catch(() => false);
};
