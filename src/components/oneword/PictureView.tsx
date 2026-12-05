import { useEffect, useState } from "react";
import type { Picture } from "@/lib/oneword/api";
import { getPicture } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";
import { Logo } from "./Logo";
import { PictureCard } from "./PictureCard";

export function PictureView({ imageId, me, banned }: { imageId: string; me: Me; banned: boolean }) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setPicture(null);
    setError(null);
    setLoading(true);
    getPicture(imageId)
      .then((result) => {
        if (active) {
          setPicture(result);
          if (!result) setError("This picture is no longer available.");
        }
      })
      .catch((err) => {
        if (active) setError(friendlyError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [imageId]);

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 pt-4 pb-12">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <a href="#/my-words" className="chunky press rounded-full bg-card px-4 py-2 font-semibold">
          ← My words
        </a>
      </header>
      <main className="mt-6">
        {error ? (
          <div className="chunky rounded-2xl bg-card p-5 text-center" role="alert">
            <p className="font-semibold">{error}</p>
          </div>
        ) : loading ? (
          <p className="text-center font-semibold">Opening picture...</p>
        ) : picture ? (
          <PictureCard
            key={picture.id}
            pic={picture}
            me={me}
            banned={banned}
            onNext={() => {
              window.location.hash = "#/my-words";
            }}
          />
        ) : null}
      </main>
    </div>
  );
}
