import { StreamClient } from "@stream-io/node-sdk";

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method Not Allowed" });
    return;
  }

  const apiKey =
    process.env.STREAM_API_KEY || process.env.VITE_STREAM_API_KEY || "";
  const secret = process.env.STREAM_API_SECRET || "";

  if (!apiKey || !secret) {
    sendJson(res, 500, {
      error: "STREAM_API_KEY and STREAM_API_SECRET are required on Vercel.",
    });
    return;
  }

  try {
    let body = req.body;
    if (!body || typeof body === "string") {
      body = JSON.parse(typeof body === "string" ? body || "{}" : "{}");
    }
    const userId = body?.userId;
    if (!userId || typeof userId !== "string") {
      sendJson(res, 400, { error: "userId is required." });
      return;
    }
    const client = new StreamClient(apiKey, secret);
    const token = client.generateUserToken({
      user_id: userId,
      validity_in_seconds: 60 * 60 * 24,
    });
    sendJson(res, 200, { token });
  } catch (error) {
    sendJson(res, 400, {
      error: "Invalid token request.",
      detail: `${error.message}`,
    });
  }
}
