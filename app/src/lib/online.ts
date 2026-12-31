import { useEffect, useState } from "react";
import { call } from "./upload";

/** Where invited people can upload. The public demo cannot take files itself, so it links here. */
export const UPLOAD_SITE = "https://bidvalens-879321992143.asia-south1.run.app";

/** The limits of the free online version, told by its server. */
export interface Online {
  entered: boolean;
  bidders: number;
  scans: number;
  pages: number;
  /** Megabytes in one upload. */
  upload: number;
  /** Megabytes in one tender, unpacked. */
  total: number;
  hours: number;
  /** Sets of sample documents to download. */
  samples: ("solar" | "bookshelves")[];
}

/** Checked before sending, because the web host cuts off larger files without saying why. */
export const tooBig = (online: Online | null | undefined, file: File) =>
  online && file.size > online.upload * 2 ** 20
    ? `${file.name} is ${Math.ceil(file.size / 2 ** 20)} MB. The free version takes up to ${online.upload} MB for each file. Make it smaller, or leave it out.`
    : "";

/** null: the program runs on this computer, or there is none. undefined: not known yet. */
export function useOnline(): Online | null | undefined {
  const [online, setOnline] = useState<Online | null>();
  useEffect(() => {
    call<{ online?: Online }>("GET", "status").then(
      (s) => setOnline(s.online ?? null),
      () => setOnline(null),
    );
  }, []);
  return online;
}

const AWAY = 30 * 60_000;

/** A free host stops an unused program after about 15 minutes. Ask for something small while a person is here. */
export function useStayOpen(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let last = Date.now();
    const here = () => void (last = Date.now());
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => addEventListener(e, here, { passive: true, capture: true }));
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - last < AWAY) call("GET", "status").catch(() => {});
    }, 4 * 60_000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => removeEventListener(e, here, { capture: true }));
    };
  }, [on]);
}
