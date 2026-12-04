import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const STORAGE_KEY = "fakhara-scroll-positions";
const MAX_ENTRIES = 100;

if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

function routeKey(location) {
  return (
    location.key || `${location.pathname}${location.search}${location.hash}`
  );
}

function readPositions() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
    return stored && typeof stored === "object" ? stored : {};
  } catch {
    return {};
  }
}

function writePositions(positions) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // Scroll restoration is an enhancement; navigation must keep working even
    // when session storage is unavailable.
  }
}

function savePosition(key, y) {
  if (!key || !Number.isFinite(y)) {
    return;
  }

  const positions = readPositions();
  positions[key] = { y: Math.max(0, Math.round(y)), updatedAt: Date.now() };

  const keys = Object.keys(positions);

  if (keys.length > MAX_ENTRIES) {
    keys
      .sort(
        (a, b) =>
          (positions[a].updatedAt || 0) - (positions[b].updatedAt || 0)
      )
      .slice(0, keys.length - MAX_ENTRIES)
      .forEach((staleKey) => delete positions[staleKey]);
  }

  writePositions(positions);
}

function readPosition(key) {
  if (!key) {
    return null;
  }

  const entry = readPositions()[key];

  if (typeof entry === "number") {
    return entry;
  }

  return entry && typeof entry.y === "number" ? entry.y : null;
}

function scrollToPosition(top) {
  const root = document.documentElement;
  const previousBehavior = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";

  try {
    window.scrollTo({ top, left: 0, behavior: "instant" });
  } catch {
    window.scrollTo(0, top);
  } finally {
    root.style.scrollBehavior = previousBehavior;
  }
}

/**
 * Restores a saved offset even when the target page renders its content
 * asynchronously. It retries for a short window while the document grows to
 * the required height, and stops immediately if the visitor scrolls first.
 */
function restorePosition(top) {
  let cancelled = false;
  let interrupted = false;
  let attempts = 0;
  let frame = 0;
  let timer = 0;

  const cancel = () => {
    cancelled = true;

    if (frame) {
      window.cancelAnimationFrame(frame);
    }

    if (timer) {
      window.clearTimeout(timer);
    }
  };

  const interrupt = () => {
    interrupted = true;
    cancel();
  };

  const apply = () => {
    if (cancelled || interrupted) {
      return;
    }

    const maxScroll = Math.max(
      0,
      Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight
      ) - window.innerHeight
    );

    // Move to the closest reachable position immediately, then keep adjusting
    // while asynchronous content grows the document towards the saved offset.
    scrollToPosition(Math.min(top, maxScroll));

    if (top > maxScroll + 1 && attempts < 100) {
      attempts += 1;
      timer = window.setTimeout(apply, 50);
      return;
    }

    if (Math.abs(window.scrollY - top) > 2 && attempts < 100) {
      attempts += 1;
      frame = window.requestAnimationFrame(apply);
    }
  };

  window.addEventListener("wheel", interrupt, { passive: true, once: true });
  window.addEventListener("touchstart", interrupt, {
    passive: true,
    once: true,
  });
  window.addEventListener("keydown", interrupt, { once: true });

  apply();

  return () => {
    cancel();
    window.removeEventListener("wheel", interrupt);
    window.removeEventListener("touchstart", interrupt);
    window.removeEventListener("keydown", interrupt);
  };
}

export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const currentKey = routeKey(location);

  useLayoutEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;

    const persist = () => savePosition(currentKey, lastY);

    const handleScroll = () => {
      lastY = window.scrollY;

      if (frame) {
        return;
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0;
        persist();
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", persist);

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [currentKey]);

  useLayoutEffect(() => {
    if (navigationType === "POP") {
      const saved = readPosition(currentKey);

      if (saved !== null) {
        return restorePosition(saved);
      }
    }

    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));

      if (target) {
        target.scrollIntoView({ behavior: "auto", block: "start" });
        return undefined;
      }
    }

    scrollToPosition(0);
    return undefined;
  }, [currentKey, location.hash, navigationType]);

  return null;
}
