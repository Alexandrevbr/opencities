"use client";
import { useEffect, useRef, useState } from "react";
import { localeOf } from "@/lib/language";
import { postcard } from "@/lib/photo-card";
import { useText } from "./text";

/** After a photo is taken: keep it plain, or as a postcard. Both stay on this device. */
export function PhotoSheet({ photo, place, file, onClose }: { photo: Blob; place: string; /** The name of the saved file, without its ending. */ file: string; onClose: () => void }) {
  const { t, language } = useText(), box = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), close = useRef(onClose);
  close.current = onClose;
  const [card, setCard] = useState<Blob | null>(null), [failed, setFailed] = useState(false), [plain, setPlain] = useState(""), [pretty, setPretty] = useState(""), [size, setSize] = useState("3 / 2");
  useEffect(() => { const u = URL.createObjectURL(photo); setPlain(u); return () => URL.revokeObjectURL(u); }, [photo]);
  useEffect(() => { if (!card) return; const u = URL.createObjectURL(card); setPretty(u); return () => URL.revokeObjectURL(u); }, [card]);
  useEffect(() => {
    let here = true;
    const day = new Intl.DateTimeFormat(localeOf(language), { month: "short", day: "numeric" }).format();
    postcard(photo, { greeting: t("walk.photo.greeting", { place }), day, font: getComputedStyle(title.current!).fontFamily }).catch(() => null).then((c) => { if (here) { setCard(c); setFailed(!c); } });
    return () => { here = false; };
  }, [photo, place, language, t]);
  // The keys of photo mode wait, and Tab stays in here.
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const all = [...box.current!.querySelectorAll<HTMLElement>("button:enabled")], i = all.indexOf(document.activeElement as HTMLElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0]?.focus(); }
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  const save = async (picture: Blob, name: string) => {
    const f = new File([picture], name, { type: picture.type });
    // A phone saves a photo from its share sheet. Elsewhere it is downloaded.
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return onClose(); } catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(f); link.download = f.name; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    onClose();
  };
  const yellow = "min-h-12 rounded-lg bg-[#f3c56b] px-3 text-[17px] leading-tight sm:px-5 font-semibold text-black hover:brightness-105 disabled:opacity-60", shown = "max-h-[52dvh] w-auto max-w-full rounded-sm shadow-2xl";
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-labelledby="photo-title" tabIndex={-1} className="fixed inset-0 z-50 overflow-y-auto bg-[#0b1a28]/85 text-white outline-none">
      <div className="flex min-h-full flex-col items-center justify-center gap-5 p-4 sm:gap-8 sm:p-6">
        <h2 ref={title} id="photo-title" className="text-center text-3xl sm:text-[2.6rem] sm:leading-tight">{t("walk.photo.choose")}</h2>
        <div className="flex w-full max-w-6xl items-end justify-center gap-3 sm:gap-10">
          <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:gap-4">
            {plain && <img src={plain} alt="" onLoad={(e) => setSize(`${e.currentTarget.naturalWidth} / ${e.currentTarget.naturalHeight}`)} className={shown} />}
            <button onClick={() => void save(photo, `${file}.jpg`)} className={yellow}>{t("walk.photo.save")}</button>
          </div>
          {!failed && <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:gap-4">
            {pretty ? <img src={pretty} alt={t("walk.photo.greeting", { place })} className={shown} /> : <div style={{ aspectRatio: size }} className="max-h-[52dvh] w-dvw max-w-full rounded-sm bg-[#faf7f0]/20" />}
            <button disabled={!card} onClick={() => card && void save(card, `${file}-postcard.jpg`)} className={yellow}>{t("walk.photo.card")}</button>
          </div>}
        </div>
        <button onClick={onClose} className="min-h-12 rounded-lg border border-white/25 bg-[#0a0a0a]/80 px-5 text-[17px] font-semibold hover:border-white">{t("walk.photo.again")}</button>
      </div>
    </div>
  );
}
