/**
 * Token URL:
 * - Default: `/api/stream-token` (Vite proxies to localhost:8787 on the PC running dev).
 * - LAN / phone fallback: set VITE_STREAM_TOKEN_BASE=http://YOUR_PC_LAN_IP:8787 so the
 *   browser can call the token server directly when needed (HTTPS mixed-content rules apply).
 */
function tokenUrl() {
  const base =
    typeof import.meta.env?.VITE_STREAM_TOKEN_BASE === "string"
      ? import.meta.env.VITE_STREAM_TOKEN_BASE.trim()
      : "";
  if (base) {
    return `${base.replace(/\/$/, "")}/api/stream-token`;
  }
  return "/api/stream-token";
}

export async function fetchStreamUserToken(userId) {
  if (!userId) {
    throw new Error("Missing Stream user id");
  }

  const url = tokenUrl();

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
      credentials: url.startsWith("/") ? "same-origin" : "omit",
    });
  } catch (error) {
    throw new Error(
      `Cannot reach token server (${url}). If testing from a phone on Wi‑Fi, use your PC URL like http://192.168.x.x:5173, or set VITE_STREAM_TOKEN_BASE to http://192.168.x.x:8787 (${error?.message || "network error"})`
    );
  }

  const text = await res.text();
  if (!res.ok) {
    let message = text || `Token endpoint failed (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.error) {
        message = parsed.error;
      }
      if (parsed?.detail) {
        message += ` (${parsed.detail})`;
      }
    } catch {
      // keep message as-is
    }
    throw new Error(message);
  }

  try {
    const json = JSON.parse(text);
    if (!json?.token || typeof json.token !== "string") {
      throw new Error("Missing token field");
    }
    return json.token;
  } catch {
    throw new Error("Invalid token payload from server.");
  }
}
