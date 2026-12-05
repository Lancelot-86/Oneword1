// Who is using this device, and which pictures they've already seen.
export type Me = { id: string; username: string; token: string };

const ME_KEY = "oneword.me";
const SEEN_KEY = "oneword.seen";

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

export function loadSeen(userId: string): Set<string> {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}");
    return new Set(Array.isArray(all[userId]) ? all[userId] : []);
  } catch {
    return new Set();
  }
}
export function addSeen(userId: string, imageId: string) {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}");
    const list: string[] = Array.isArray(all[userId]) ? all[userId] : [];
    if (!list.includes(imageId)) list.push(imageId);
    all[userId] = list.slice(-2000);
    localStorage.setItem(SEEN_KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: the database copy still works */
  }
}
