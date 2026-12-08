"use client";

import { useEffect } from "react";

/**
 * Shared page scroll lock — the mechanism behind the app's popup rule:
 * while ANY popup or overlay is open, the page behind it must not
 * scroll (and the popup's backdrop keeps it non-interactive).
 *
 * Technique: the body is taken out of flow (position: fixed, offset by
 * the current scroll position, so the page looks exactly as it did)
 * and overflow is hidden on the root element. `overflow: hidden` alone
 * is NOT enough — a hidden-overflow box stays scrollable
 * programmatically — but with the body fixed, the document has no
 * scrollable overflow left, so neither wheel/touch input nor
 * window.scrollTo can move the page. On release every saved style is
 * restored and the scroll position is put back.
 *
 * Locks are reference-counted at module level, so stacked or nested
 * popups compose correctly: the page stays locked until the LAST open
 * popup closes.
 */
type SavedBodyStyle = {
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
  overflow: string;
  paddingRight: string;
};

let lockCount = 0;
let saved: { htmlOverflow: string; body: SavedBodyStyle; scrollY: number } | null = null;

function acquireScrollLock() {
  if (lockCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    saved = {
      htmlOverflow: html.style.overflow,
      body: {
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width,
        overflow: body.style.overflow,
        paddingRight: body.style.paddingRight,
      },
      scrollY,
    };
    html.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    // Keep the layout from widening into the space the (now hidden)
    // scrollbar occupied.
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
  }
  lockCount += 1;
}

function releaseScrollLock() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount === 0 && saved) {
    const html = document.documentElement;
    const body = document.body;
    html.style.overflow = saved.htmlOverflow;
    body.style.position = saved.body.position;
    body.style.top = saved.body.top;
    body.style.left = saved.body.left;
    body.style.right = saved.body.right;
    body.style.width = saved.body.width;
    body.style.overflow = saved.body.overflow;
    body.style.paddingRight = saved.body.paddingRight;
    const { scrollY } = saved;
    saved = null;
    window.scrollTo(0, scrollY);
  }
}

/** Lock page scrolling while `active` is true. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    acquireScrollLock();
    return releaseScrollLock;
  }, [active]);
}

/**
 * Lock page scrolling for as long as this component is mounted. Lets
 * server components (e.g. the BrandLoader loading screen) hold the
 * lock without becoming client components themselves.
 */
export function ScrollLock() {
  useScrollLock(true);
  return null;
}
