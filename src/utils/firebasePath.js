/**
 * Encodes display names into a single safe Realtime Database path segment.
 * Prevents '/', '.', '#' etc. from breaking refs like .../typing/{name}.
 */

export function encodeUserSegment(displayName) {
  const normalized = String(displayName ?? "").trim();
  if (!normalized) {
    return "guest";
  }
  const shortened = normalized.slice(0, 96);
  const b64 = btoa(unescape(encodeURIComponent(shortened))).replace(/\+/g, "-").replace(/\//g, "_");
  const trimmed = b64.replace(/=+$/, "");
  return trimmed.length ? `u_${trimmed}` : "guest";
}

export function decodeUserSegment(seg) {
  if (!seg || seg === "guest") {
    return seg === "guest" ? "Guest" : "?";
  }
  if (!String(seg).startsWith("u_")) {
    return String(seg);
  }
  try {
    const body = seg.slice(2).replace(/-/g, "+").replace(/_/g, "/");
    let padded = body;
    const mod = padded.length % 4;
    if (mod !== 0) {
      padded += "=".repeat(4 - mod);
    }
    return decodeURIComponent(escape(atob(padded)));
  } catch {
    return String(seg);
  }
}
