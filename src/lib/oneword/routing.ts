export type View = { kind: "feed" | "my-words" | "admin" } | { kind: "picture"; imageId: string };

export function parseHashView(hash: string): View {
  const path = hash.replace(/^#\/?/, "");
  if (path === "admin") return { kind: "admin" };
  if (path === "my-words") return { kind: "my-words" };
  const picture = path.match(/^picture\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i);
  if (picture?.[1]) return { kind: "picture", imageId: picture[1] };
  return { kind: "feed" };
}
