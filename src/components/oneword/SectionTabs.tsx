import { Image, MessageCircle } from "lucide-react";

export function SectionTabs({ active }: { active: "feed" | "my-words" }) {
  return (
    <nav className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5" aria-label="OneWord sections">
      <a
        href="#/"
        aria-current={active === "feed" ? "page" : undefined}
        className={`flex items-center justify-center gap-2 rounded-xl py-3 font-bold ${active === "feed" ? "chunky bg-card" : "text-muted-foreground hover:text-foreground"}`}
      >
        <Image className="size-4" /> Pictures
      </a>
      <a
        href="#/my-words"
        aria-current={active === "my-words" ? "page" : undefined}
        className={`flex items-center justify-center gap-2 rounded-xl py-3 font-bold ${active === "my-words" ? "chunky bg-card" : "text-muted-foreground hover:text-foreground"}`}
      >
        <MessageCircle className="size-4" /> My words
      </a>
    </nav>
  );
}
