import { useEffect, useState } from "react";
import { isConfigured } from "@/lib/oneword/supabase";
import { loadMe, saveMe, clearMe, type Me } from "@/lib/oneword/session";
import { whoami } from "@/lib/oneword/api";
import { Welcome } from "./Welcome";
import { Feed } from "./Feed";
import { Admin } from "./Admin";
import { SetupNeeded } from "./SetupNeeded";
import { MyWords } from "./MyWords";
import { PictureView } from "./PictureView";
import { parseHashView } from "@/lib/oneword/routing";

/** Hash-based views keep the static GitHub Pages site refresh-safe. */
function useHashView() {
  const [view, setView] = useState(() => parseHashView(window.location.hash));
  useEffect(() => {
    const on = () => setView(parseHashView(window.location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return view;
}

export function OneWordApp() {
  const view = useHashView();
  const [me, setMe] = useState<Me | null>(() => loadMe());
  const [banned, setBanned] = useState(false);

  // Check the saved user still exists (e.g. after a database reset) and isn't banned.
  useEffect(() => {
    if (!isConfigured || !me) return;
    whoami(me.token)
      .then((u) => {
        if (!u) {
          clearMe();
          setMe(null);
        } else setBanned(u.banned);
      })
      .catch(() => {});
  }, [me]);

  if (!isConfigured) return <SetupNeeded />;
  if (view.kind === "admin") return <Admin />;
  if (!me)
    return (
      <Welcome
        onDone={(m) => {
          saveMe(m);
          setMe(m);
        }}
      />
    );
  if (view.kind === "my-words") return <MyWords me={me} />;
  if (view.kind === "picture") return <PictureView imageId={view.imageId} me={me} banned={banned} />;
  return (
    <Feed
      me={me}
      banned={banned}
      onSignOut={() => {
        clearMe();
        setMe(null);
      }}
    />
  );
}
