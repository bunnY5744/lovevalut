import http from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { StreamClient } from "@stream-io/node-sdk";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "..", ".env") });

const PORT = Number(process.env.STREAM_TOKEN_SERVER_PORT || 8787);
const API_KEY =
  process.env.STREAM_API_KEY || process.env.VITE_STREAM_API_KEY || "";
const SECRET = process.env.STREAM_API_SECRET || "";

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = req.url || "";
  const match = req.method === "POST" && url.startsWith("/api/stream-token");
  const optionsPreflight = req.method === "OPTIONS" && url.startsWith("/api/stream-token");

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (optionsPreflight) {
    res.statusCode = 204;
    return res.end();
  }

  if (!match) {
    res.statusCode = 404;
    return res.end("Not Found");
  }

  try {
    if (!SECRET) {
      res.setHeader("Content-Type", "application/json");
      res.statusCode = 500;
      return res.end(
        JSON.stringify({
          error:
            "STREAM_API_SECRET is empty. Add it to the project .env file from GetStream Dashboard (API secret), save, then restart npm run dev.",
        })
      );
    }
    if (!API_KEY) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ error: "STREAM_API_KEY is missing." }));
    }
    const raw = await readBody(req);
    const payload = JSON.parse(raw || "{}");
    const userId = payload.userId;
    if (!userId || typeof userId !== "string") {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ error: "userId is required." }));
    }
    const streamClient = new StreamClient(API_KEY, SECRET);
    const token = streamClient.generateUserToken({
      user_id: userId,
      validity_in_seconds: 60 * 60 * 24,
    });
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ token }));
  } catch (error) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "Invalid request.", detail: `${error.message}` }));
  }
});

const HOST = process.env.STREAM_TOKEN_SERVER_HOST || "0.0.0.0";

server.listen(PORT, HOST, () => {
  console.info(
    `[LoveVault] Stream token API http://127.0.0.1:${PORT}/api/stream-token (bound ${HOST}; other devices may use http://<this-PC-WiFi-ip>:${PORT}/api/stream-token)`
  );
  if (!SECRET) {
    console.warn("[LoveVault] STREAM_API_SECRET is empty: add it to .env for video tokens.");
  }
});
