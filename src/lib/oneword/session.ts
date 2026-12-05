// Which account is using this device.
export type Me = { id: string; username: string; token: string };

const ME_KEY = "oneword.me";

export function loadMe(): Me | null {
  try {
    const v = JSON.parse(localStorage.getItem(ME_KEY) ?? "null");
    return v && v.id && v.token && v.username ? v : null;
  } catch {
    return null;
  }
}
export function saveMe(me: Me) {
  localStorage.setItem(ME_KEY, JSON.stringify(me));
}
export function clearMe() {
  localStorage.removeItem(ME_KEY);
}
