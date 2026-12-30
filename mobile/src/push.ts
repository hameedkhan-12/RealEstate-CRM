import { api } from './api';

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toBytes = (key: string) =>
  Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

// ready never settles when no service worker is installed (development).
const registration = async () => (await navigator.serviceWorker.getRegistration()) ?? null;

export const enablePush = async (publicKey: string) => {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Notifications are blocked. Allow them in your browser settings.');
  }
  const worker = await registration();
  if (!worker) throw new Error('Notifications are not ready yet. Reload the app and try again.');
  await subscribe(worker, publicKey);
};

const subscribe = async (worker: ServiceWorkerRegistration, publicKey: string) => {
  const options = { userVisibleOnly: true, applicationServerKey: toBytes(publicKey) };
  let subscription;
  try {
    subscription = await worker.pushManager.subscribe(options);
  } catch (error) {
    // Made with an older server key: replace it.
    const old = await worker.pushManager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    subscription = await worker.pushManager.subscribe(options);
  }
  const { endpoint, keys } = subscription.toJSON();
  await api.subscribe({ endpoint: endpoint!, keys: keys as { p256dh: string; auth: string } });
};

// At every start: links this phone to whoever is signed in now.
export const refreshPush = async () => {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const worker = await registration();
  if (!worker || !(await worker.pushManager.getSubscription())) return;
  const { publicKey } = await api.notifications();
  if (publicKey) await subscribe(worker, publicKey);
};

export const pushEnabled = async () =>
  pushSupported() && Notification.permission === 'granted'
  && !!(await (await registration())?.pushManager.getSubscription());

export const disablePush = async () => {
  if (!pushSupported()) return;
  const subscription = await (await registration())?.pushManager.getSubscription();
  if (!subscription) return;
  await api.unsubscribe(subscription.endpoint).catch(() => {});
  await subscription.unsubscribe();
};
