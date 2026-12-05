import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { checkFile, compressImage } from "@/lib/oneword/image";
import { createImage, getPicture, uploadFile, type Picture } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import { CAPTION_MAX, cleanCaption } from "@/lib/oneword/word";
import type { Me } from "@/lib/oneword/session";
import { burst } from "./confetti";

export function UploadSheet({
  me,
  banned,
  onClose,
  onUploaded,
}: {
  me: Me;
  banned: boolean;
  onClose: () => void;
  onUploaded: (p: Picture) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy.current && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function pick(f: File | undefined) {
    if (!f) return;
    const err = checkFile(f);
    setError(err);
    if (err) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function upload() {
    if (!file || busy.current) return;
    busy.current = true;
    setError(null);
    setProgress(0);
    try {
      const { blob, ext } = await compressImage(file);
      const { url, path } = await uploadFile(me, blob, ext, setProgress);
      const id = await createImage(me, url, path, cleanCaption(caption));
      burst(true);
      setDone(true);
      const pic = await getPicture(id);
      if (pic) onUploaded(pic);
    } catch (e) {
      setError(friendlyError(e));
      setProgress(null);
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="upload-title">
      <div className="chunky animate-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-card p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center">
          <h2 id="upload-title" className="text-2xl font-bold">
            {done ? "It's up!" : "Share a picture"}
          </h2>
          <button onClick={onClose} className="chunky press rounded-full bg-muted p-2" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        {banned ? (
          <p className="mt-4">You've been banned, so uploading is off for you.</p>
        ) : done ? (
          <div className="mt-4 text-center">
            <p className="text-6xl" aria-hidden>
              🥳
            </p>
            <p className="mt-2">Your picture is live! Everyone can now leave their one word on it.</p>
            <button onClick={onClose} className="chunky press mt-5 h-14 w-full rounded-2xl bg-primary text-lg font-bold">
              Back to the feed
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="press mt-4 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border-3 border-dashed border-foreground bg-muted"
            >
              {preview ? (
                <img src={preview} alt="Preview of your picture" className="h-full w-full object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-2 font-semibold">
                  <ImagePlus className="size-10" />
                  Tap to choose a picture
                  <span className="text-sm font-normal text-muted-foreground">JPG, PNG or WebP, up to 7 MB</span>
                </span>
              )}
            </button>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label="Choose a picture" />

            <label htmlFor="caption" className="mt-4 block font-semibold">
              Caption <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="caption"
              value={caption}
              maxLength={CAPTION_MAX}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="A tiny hint, if you like"
              className="mt-1 h-12 w-full rounded-2xl border-3 border-foreground bg-background px-4 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {caption.length}/{CAPTION_MAX}
            </p>

            <div className="mt-2 rounded-2xl bg-secondary/60 p-3 text-sm">
              <p className="font-bold">House rules</p>
              <ul className="mt-1 list-disc pl-5">
                <li>Nothing explicit or illegal</li>
                <li>No personal info (addresses, phone numbers...)</li>
                <li>No photos of people without their permission</li>
              </ul>
            </div>

            {progress !== null && (
              <div className="mt-4 h-5 overflow-hidden rounded-full border-3 border-foreground bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
                <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
            )}
            <p className="mt-2 min-h-5 text-sm font-semibold text-destructive" aria-live="polite">
              {error}
            </p>
            <button
              onClick={upload}
              disabled={!file || progress !== null}
              className="chunky press mt-1 h-14 w-full rounded-2xl bg-primary text-lg font-bold disabled:opacity-50"
            >
              {progress !== null ? `Uploading ${progress}%` : "Upload it!"}
            </button>
            <p className="mt-2 text-center text-xs text-muted-foreground">Up to 10 pictures a day.</p>
          </>
        )}
      </div>
    </div>
  );
}
