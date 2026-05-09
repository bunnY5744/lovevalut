import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import {
  CallingState,
  CallControls,
  ParticipantView,
  StreamCall,
  StreamVideo,
  StreamVideoClient,
  StreamTheme,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { fetchStreamUserToken } from "../utils/streamToken";
import { sanitizeStreamCallId, sanitizeStreamUserId } from "../utils/streamIds";

function waitUntilConnected(client, timeoutMs = 28000) {
  if (client.state.connectedUser) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let done = false;
    let subscription;

    const clearSub = () => {
      try {
        subscription?.unsubscribe?.();
      } catch {
        /* ignore */
      }
      subscription = undefined;
    };

    const timer = window.setTimeout(() => {
      if (!done) {
        done = true;
        window.clearTimeout(timer);
        clearSub();
        reject(
          new Error(
            "Stream login timed out. Check STREAM_API_SECRET in .env & token server, restart npm run dev. On phone: open http://<your-PC-Wi-Fi-IP>:5173 (same network)."
          )
        );
      }
    }, timeoutMs);

    if (typeof client.state.connectedUser$.subscribe !== "function") {
      window.clearTimeout(timer);
      reject(new Error("Stream client state unavailable — check @stream-io/video-react-sdk install."));
      return;
    }

    subscription = client.state.connectedUser$.subscribe((user) => {
      if (user && !done) {
        done = true;
        window.clearTimeout(timer);
        clearSub();
        resolve();
      }
    });
  });
}

function isPermissionDeniedError(error) {
  const name = error?.name ? String(error.name) : "";
  const message = error?.message ? String(error.message) : "";
  return (
    name === "NotAllowedError" ||
    name === "NotFoundError" ||
    message.includes("Permission") ||
    message.includes("denied") ||
    message.includes("NotAllowed") ||
    message.includes("blocked")
  );
}

function PartnerAndLocalVideos({ onDisconnected }) {
  const { useCallCallingState, useLocalParticipant, useRemoteParticipants } = useCallStateHooks();
  const callingState = useCallCallingState();
  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();

  useEffect(() => {
    if (callingState === CallingState.LEFT) {
      onDisconnected();
    }
  }, [callingState, onDisconnected]);

  const partnered = remoteParticipants && remoteParticipants.length > 0;
  const bannerText = partnered ? "Encrypted Call Connected" : "Connecting...";

  if (callingState === CallingState.JOINING || callingState === CallingState.RECONNECTING) {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          backgroundColor: "#09090f",
          color: "#f0e6ff",
          fontWeight: 600,
        }}
      >
        Connecting…
      </div>
    );
  }

  return (
    <StreamTheme style={{ background: "transparent" }}>
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          backgroundColor: "#000",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            color: "#f0e6ff",
            fontSize: "14px",
            fontWeight: 600,
            backgroundColor: "rgba(16,16,26,0.7)",
            border: "1px solid #2a2040",
            borderRadius: "999px",
            padding: "8px 14px",
            zIndex: 12,
          }}
        >
          {bannerText}
        </div>

        <div style={{ position: "absolute", inset: 0, backgroundColor: "#09090f" }}>
          {remoteParticipants?.length ? (
            remoteParticipants.map((participant) => (
              <div
                key={participant.sessionId}
                style={{
                  position: "absolute",
                  inset: 0,
                }}
              >
                <ParticipantView participant={participant} />
              </div>
            ))
          ) : (
            <div
              style={{
                color: "#8b7aa8",
                textAlign: "center",
                paddingTop: "38vh",
                fontSize: "15px",
                fontWeight: 500,
              }}
            >
              Waiting for partner to join this room …
            </div>
          )}
        </div>

        {localParticipant ? (
          <div
            style={{
              position: "absolute",
              width: "120px",
              height: "180px",
              right: "14px",
              bottom: "90px",
              borderRadius: "16px",
              border: "2px solid #e84393",
              overflow: "hidden",
              boxShadow: "0 14px 30px rgba(0,0,0,0.45)",
              zIndex: 10,
              backgroundColor: "#111",
            }}
          >
            <ParticipantView participant={localParticipant} />
          </div>
        ) : null}

        <div
          style={{
            position: "absolute",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            gap: "10px",
            zIndex: 11,
          }}
        >
          <CallControls />
        </div>
      </div>
    </StreamTheme>
  );
}

function VideoCall({ userName, roomId, open, onClose }) {
  const apiKey = import.meta.env.VITE_STREAM_API_KEY || "";
  const streamUserId = useMemo(() => sanitizeStreamUserId(roomId, userName), [roomId, userName]);
  const callId = useMemo(() => sanitizeStreamCallId(roomId), [roomId]);

  const [session, setSession] = useState(null);
  const [setupError, setSetupError] = useState("");
  const [loadingHint, setLoadingHint] = useState("");
  const sessionRef = useRef(null);
  sessionRef.current = session;

  const teardown = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) {
      setSession(null);
      return;
    }
    sessionRef.current = null;
    setSession(null);
    try {
      await current.call.leave();
    } catch {
      // intentionally ignored cleanup
    }
    try {
      await current.client.disconnectUser();
    } catch {
      // intentionally ignored cleanup
    }
  }, []);

  const handleDisconnected = useCallback(() => {
    void teardown().finally(() => onClose());
  }, [onClose, teardown]);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!open) {
        await teardown();
        return;
      }
      setSetupError("");
      setLoadingHint("");
      await teardown();

      try {
        if (!apiKey) {
          throw new Error("Missing VITE_STREAM_API_KEY (.env)");
        }

        setLoadingHint("Fetching video token…");
        const firstToken = await fetchStreamUserToken(streamUserId);

        const tokenProvider = async () => fetchStreamUserToken(streamUserId);

        const client = new StreamVideoClient({
          apiKey,
          user: {
            id: streamUserId,
            name: userName,
            image: `https://getstream.io/random_svg/?id=${encodeURIComponent(streamUserId)}&name=${encodeURIComponent(
              userName
            )}`,
          },
          token: firstToken,
          tokenProvider,
        });

        setLoadingHint("Signing in to GetStream…");
        await waitUntilConnected(client);

        const call = client.call("default", callId);

        setLoadingHint("Starting camera — joining call…");

        try {
          await call.join({
            create: true,
          });
        } catch (joinError) {
          if (isPermissionDeniedError(joinError)) {
            throw new Error("Camera/microphone permission denied.");
          }
          throw joinError;
        }

        if (cancelled) {
          await call.leave().catch(() => {});
          await client.disconnectUser().catch(() => {});
          return;
        }

        const snapshot = { client, call };
        sessionRef.current = snapshot;
        setSession(snapshot);
        setLoadingHint("");
      } catch (error) {
        if (!cancelled) {
          setSetupError(`${error.message || error}`);
          setLoadingHint("");
          setSession(null);
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      void teardown();
    };
  }, [apiKey, callId, open, streamUserId, teardown, userName]);

  if (!open) {
    return null;
  }

  if (!session) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "#000",
          zIndex: 9999,
          display: "grid",
          placeItems: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            color: "#f0e6ff",
            textAlign: "center",
            maxWidth: "360px",
            lineHeight: 1.5,
          }}
        >
          {setupError ? (
            <>
              <div style={{ fontWeight: 700, marginBottom: "12px", color: "#ffd1df" }}>
                Unable to start call
              </div>
              <div style={{ color: "#8b7aa8", fontSize: "14px" }}>{setupError}</div>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 700, marginBottom: "12px", color: "#f0e6ff" }}>
                Connecting to GetStream Video…
              </div>
              {loadingHint ? (
                <div style={{ color: "#a78bfa", fontSize: "13px", marginBottom: "8px" }}>{loadingHint}</div>
              ) : null}
              <div style={{ color: "#8b7aa8", fontSize: "13px" }}>
                App ID {import.meta.env.VITE_STREAM_APP_ID || "?"} • room <code>{callId}</code>
              </div>
              <div style={{ color: "#6b6280", fontSize: "12px", marginTop: "12px", lineHeight: 1.45 }}>
                Phone + laptop without deploy: use the printed <strong>http://LAN-IP:5173</strong> from terminal (same
                Wi‑Fi). Ensure Windows Firewall allows port 5173.
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => handleDisconnected()}
            style={{
              marginTop: "22px",
              border: "1px solid #2a2040",
              borderRadius: "999px",
              padding: "10px 22px",
              backgroundColor: "rgba(239,68,68,0.96)",
              color: "#fff",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "#000",
        zIndex: 9999,
      }}
    >
      <StreamVideo client={session.client}>
        <StreamCall call={session.call}>
          <PartnerAndLocalVideos onDisconnected={handleDisconnected} />
        </StreamCall>
      </StreamVideo>
    </div>
  );
}

export default VideoCall;
