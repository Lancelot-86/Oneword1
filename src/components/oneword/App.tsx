import { useEffect, useState } from "react";
import { isConfigured } from "@/lib/oneword/supabase";
import { loadMe, saveMe, clearMe, type Me } from "@/lib/oneword/session";
import { whoami } from "@/lib/oneword/api";
import { Welcome } from "./Welcome";
import { Feed } from "./Feed";
import { Admin } from "./Admin";
import { SetupNeeded } from "./SetupNeeded";

/** Hash-based views so the static GitHub Pages site never 404s on refresh: "#/" and "#/admin". */
function useHashView() {
  const read = () => (window.location.hash.replace(/^#\/?/, "").startsWith("admin") ? "admin" : "feed");
  const [view, setView] = useState<"feed" | "admin">(read);
  useEffect(() => {
    const on = () => setView(read());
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
  if (view === "admin") return <Admin />;
  if (!me)
    return (
      <Welcome
        onDone={(m) => {
          saveMe(m);
          setMe(m);
        }}
      />
    );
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
