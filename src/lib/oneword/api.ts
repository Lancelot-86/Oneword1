// All reads and writes OneWord makes. Writes go through database functions that
// check the user's secret token (see sql/setup.sql).
import { sb, SUPABASE_URL, SUPABASE_ANON_KEY, BUCKET } from "./supabase";
import type { Me } from "./session";

export type Picture = {
  id: string;
  url: string;
  caption: string | null;
  created_at: string;
  user_id: string;
  username: string;
};

export type WordBubble = {
  id: string;
  word: string;
  user_id: string;
  username: string;
  likes: string[]; // user ids who liked
};

export type MyComment = {
  comment_id: string;
  image_id: string;
  word: string;
  commented_at: string;
  image_url: string;
  caption: string | null;
  picture_username: string;
  like_count: number;
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const usernameAvailable = (name: string) => rpc<boolean>("username_available", { p_username: name });

async function authUser(fn: "create_user" | "login_user", name: string, password: string): Promise<Me> {
  const rows = await rpc<{ user_id: string; username: string; token: string }[]>(fn, { p_username: name, p_password: password });
  const r = rows[0];
  if (!r) throw new Error("Could not create user");
  return { id: r.user_id, username: r.username, token: r.token };
}

export const createUser = (name: string, password: string) => authUser("create_user", name, password);
export const loginUser = (name: string, password: string) => authUser("login_user", name, password);
export const setPassword = (me: Me, password: string) =>
  rpc<boolean>("set_password", { p_token: me.token, p_password: password });

export async function whoami(token: string) {
  const rows = await rpc<{ user_id: string; username: string; banned: boolean }[]>("whoami", { p_token: token });
  return rows[0] ?? null;
}

export const mySeen = (me: Me) => rpc<string[]>("my_seen", { p_token: me.token });
export const myComments = (me: Me) => rpc<MyComment[]>("my_comments", { p_token: me.token });
export const markSeen = (me: Me, imageId: string) => rpc<null>("mark_seen", { p_token: me.token, p_image_id: imageId });
export const addComment = (me: Me, imageId: string, word: string) =>
  rpc<string>("add_comment", { p_token: me.token, p_image_id: imageId, p_word: word });
export const toggleLike = (me: Me, commentId: string) =>
  rpc<boolean>("toggle_like", { p_token: me.token, p_comment_id: commentId });

type ImageRow = { id: string; url: string; caption: string | null; created_at: string; user_id: string; users: { username: string } | null };

export async function listPictures(): Promise<Picture[]> {
  const { data, error } = await sb()
    .from("images")
    .select("id,url,caption,created_at,user_id,users(username)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data as unknown as ImageRow[]).map(toPicture);
}

export async function getPicture(id: string): Promise<Picture | null> {
  const { data, error } = await sb().from("images").select("id,url,caption,created_at,user_id,users(username)").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toPicture(data as unknown as ImageRow) : null;
}

function toPicture(r: ImageRow): Picture {
  return { id: r.id, url: r.url, caption: r.caption, created_at: r.created_at, user_id: r.user_id, username: r.users?.username ?? "someone" };
}

export async function listWords(imageId: string): Promise<WordBubble[]> {
  const { data, error } = await sb()
    .from("comments")
    .select("id,word,user_id,users(username),likes(user_id)")
    .eq("image_id", imageId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  type Row = { id: string; word: string; user_id: string; users: { username: string } | null; likes: { user_id: string }[] };
  return (data as unknown as Row[]).map((r) => ({
    id: r.id,
    word: r.word,
    user_id: r.user_id,
    username: r.users?.username ?? "someone",
    likes: r.likes.map((l) => l.user_id),
  }));
}

/** Upload with a progress callback (supabase-js has no upload progress, so use XHR). */
export function uploadFile(me: Me, blob: Blob, ext: string, onProgress: (pct: number) => void): Promise<{ path: string; url: string }> {
  const path = `${me.id}/${crypto.randomUUID()}.${ext}`;
  const type = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`);
    xhr.setRequestHeader("apikey", SUPABASE_ANON_KEY);
    xhr.setRequestHeader("Authorization", `Bearer ${SUPABASE_ANON_KEY}`);
    xhr.setRequestHeader("Content-Type", type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ path, url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}` });
      } else reject(new Error(xhr.responseText || "Upload failed"));
    };
    xhr.onerror = () => reject(new Error("Failed to fetch"));
    xhr.send(blob);
  });
}

export const createImage = (me: Me, url: string, path: string, caption: string) =>
  rpc<string>("create_image", { p_token: me.token, p_url: url, p_path: path, p_caption: caption });

// ----- Admin -----
export type AdminRow = Picture & { path: string; banned: boolean; comment_count: number };
export const adminLogin = (pass: string) => rpc<boolean>("admin_login", { p_passcode: pass });
export const adminList = (pass: string) => rpc<AdminRow[]>("admin_list_images", { p_passcode: pass });
export async function adminDelete(pass: string, imageId: string) {
  const path = await rpc<string | null>("admin_delete_image", { p_passcode: pass, p_image_id: imageId });
  if (path) await sb().storage.from(BUCKET).remove([path]);
}
export const adminSetBan = (pass: string, username: string, banned: boolean) =>
  rpc<boolean>("admin_set_ban", { p_passcode: pass, p_username: username, p_banned: banned });
