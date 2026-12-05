import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { OneWordApp } from "@/components/oneword/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OneWord: one picture, one word" },
      { name: "description", content: "Share a picture. Everyone leaves exactly one word on it." },
    ],
  }),
  component: Index,
});

function Index() {
  // OneWord is fully client-side (it also ships as a static GitHub Pages site).
  return (
    <ClientOnly fallback={<div className="min-h-screen" />}>
      <OneWordApp />
    </ClientOnly>
  );
}
