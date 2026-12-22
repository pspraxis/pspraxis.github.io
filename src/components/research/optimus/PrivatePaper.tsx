"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readPaperFile, type OpenPaper } from "./access";
import { MONO, goldText } from "./theme";

/**
 * Shows a private paper page in a frame that fills the window under the site
 * header. The page opens first; its figures follow one by one. The frame has no
 * access to this site's storage or sign-in.
 */
export function PrivatePaper({ slug, title, paper }: { slug: string; title: string; paper: OpenPaper }) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    readPaperFile(slug, paper.token, "page.html").then((body) => {
      if (!alive) return;
      if (body) setHtml(body);
      else setFailed(true);
    });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive = false;
      document.body.style.overflow = prev;
    };
  }, [slug, paper.token]);

  useEffect(() => {
    let alive = true;
    let started = false;
    const onReady = async (e: MessageEvent) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win || e.data !== "paper-ready" || started) return;
      started = true;
      const queue = paper.files.filter((f) => f !== "page.html");
      const next = async () => {
        for (let path = queue.shift(); path && alive; path = queue.shift()) {
          const body = await readPaperFile(slug, paper.token, path);
          // The sealed frame has no origin to name; it only ever holds this page.
          if (body && alive) win.postMessage({ path, body }, "*");
        }
      };
      await Promise.all([next(), next(), next(), next()]);
    };
    window.addEventListener("message", onReady);
    return () => {
      alive = false;
      window.removeEventListener("message", onReady);
    };
  }, [slug, paper]);

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-center justify-center" style={{ background: "#050506" }} data-lenis-prevent>
      {html ? (
        <iframe
          ref={frame}
          title={title}
          srcDoc={html}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          className="h-full w-full border-0"
        />
      ) : (
        <p className="px-6 text-center text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
          {failed ? "The page could not be loaded. Please reload." : "Opening the paper…"}
        </p>
      )}
    </div>,
    document.body,
  );
}
