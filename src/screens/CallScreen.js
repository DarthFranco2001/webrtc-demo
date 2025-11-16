import { useParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import io from "socket.io-client";

const SIGNALING_URL = "http://192.168.100.16:9000"; // tu servidor Flask en LAN

export default function CallScreen() {
  const { username, room } = useParams();
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);

  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const joinedRef = useRef(false);
  const makingOfferRef = useRef(false);

  const [needsUserGesture, setNeedsUserGesture] = useState(true); // para habilitar audio remoto

  const createPC = () => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    pc.onicecandidate = (e) => {
      if (e.candidate && socketRef.current) {
        socketRef.current.emit("data", {
          username,
          room,
          data: { type: "candidate", candidate: e.candidate },
        });
      }
    };

    pc.ontrack = async (e) => {
      if (remoteVideo.current && !remoteVideo.current.srcObject) {
        remoteVideo.current.srcObject = e.streams[0];
        // algunos navegadores bloquean autoplay con audio: intentamos play()
        try {
          await remoteVideo.current.play();
          setNeedsUserGesture(false);
        } catch {
          setNeedsUserGesture(true); // requerirá clic del usuario
        }
      }
    };

    // agrega pistas locales si ya están
    const stream = localVideo.current?.srcObject;
    if (stream) {
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    }

    pcRef.current = pc;
    return pc;
  };

  const emitLocalDescription = () => {
    if (!socketRef.current || !pcRef.current?.localDescription) return;
    const { type, sdp } = pcRef.current.localDescription;
    socketRef.current.emit("data", { username, room, data: { type, sdp } });
  };

  const sendOffer = async () => {
    const pc = createPC();
    if (makingOfferRef.current || pc.signalingState !== "stable") return;
    try {
      makingOfferRef.current = true;
      await pc.setLocalDescription(await pc.createOffer());
      emitLocalDescription();
    } finally {
      makingOfferRef.current = false;
    }
  };

  const sendAnswer = async () => {
    const pc = createPC();
    if (!pc.remoteDescription || pc.remoteDescription.type !== "offer") return;
    await pc.setLocalDescription(await pc.createAnswer());
    emitLocalDescription();
  };

  useEffect(() => {
    let mounted = true;

    (async () => {
      // 1) Captura de audio+video (con mejoras para llamadas)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 360 },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!mounted) return;

      // tu propio preview: MUTED para evitar feedback
      localVideo.current.srcObject = stream;
      localVideo.current.muted = true;

      // 2) socket (una sola vez)
      if (!socketRef.current) {
        socketRef.current = io(SIGNALING_URL, { autoConnect: false, reconnection: false });
      }

      // 3) join una sola vez
      if (!joinedRef.current) {
        socketRef.current.connect();
        socketRef.current.emit("join", { username, room });
        joinedRef.current = true;
      }

      // 4) prepara RTCPeerConnection y sube pistas locales
      const pc = createPC();
      // si creaste PC antes de tener stream, asegúrate de agregar pistas:
      if (pc && stream && pc.getSenders().length === 0) {
        stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      }

      // 5) listeners (limpia antes)
      socketRef.current.off("ready");
      socketRef.current.off("data");

      socketRef.current.on("ready", () => {
        createPC();
        sendOffer();
      });

      socketRef.current.on("data", async (data) => {
        const pcIn = createPC();

        if (data.type === "offer") {
          if (pcIn.signalingState !== "stable") return;
          await pcIn.setRemoteDescription(new RTCSessionDescription(data));
          await sendAnswer();

        } else if (data.type === "answer") {
          if (pcIn.signalingState === "have-local-offer") {
            await pcIn.setRemoteDescription(new RTCSessionDescription(data));
          }

        } else if (data.type === "candidate") {
          try {
            await pcIn.addIceCandidate(new RTCIceCandidate(data.candidate));
          } catch (e) {
            console.error("Error addIceCandidate:", e);
          }
        }
      });
    })();

    return () => {
      mounted = false;
      if (pcRef.current) {
        try {
          pcRef.current.getSenders()?.forEach((s) => s.track?.stop());
          pcRef.current.close();
        } catch {}
        pcRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.off("ready");
        socketRef.current.off("data");
      }
      joinedRef.current = false;
    };
  }, [room, username]);

  const enableAudio = async () => {
    try {
      if (remoteVideo.current) {
        remoteVideo.current.muted = false; // aseguramos que suene
        await remoteVideo.current.play();
        setNeedsUserGesture(false);
      }
    } catch (e) {
      console.warn("No se pudo iniciar audio:", e);
    }
  };

  return (
    <div style={{ textAlign: "center" }}>
      <h3>Usuario: {username} — Sala: {room}</h3>

      <video autoPlay muted playsInline ref={localVideo} width="320" height="240" />
      <video autoPlay playsInline ref={remoteVideo} width="320" height="240" />

      {needsUserGesture && (
        <div style={{ marginTop: 12 }}>
          <button onClick={enableAudio}>🔊 Habilitar audio</button>
        </div>
      )}
    </div>
  );
}
