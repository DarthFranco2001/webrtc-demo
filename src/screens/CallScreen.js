import { useParams } from "react-router-dom";
import { useEffect, useRef } from "react";
import io from "socket.io-client";

const SIGNALING_URL = "http://192.168.100.16:9000"; // ← tu servidor Flask-SocketIO en LAN

export default function CallScreen() {
  const { username, room } = useParams();
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);

  // refs para evitar duplicados y carreras
  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const joinedRef = useRef(false);
  const makingOfferRef = useRef(false);

  const createPC = () => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" }, // ayuda en LAN y general
      ],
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

    pc.ontrack = (e) => {
      if (remoteVideo.current && !remoteVideo.current.srcObject) {
        remoteVideo.current.srcObject = e.streams[0];
      }
    };

    // agrega las pistas locales (si ya están)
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
    // evita ofertas duplicadas o fuera de "stable"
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
    // solo responde si existe remote offer
    if (!pc.remoteDescription || pc.remoteDescription.type !== "offer") return;
    await pc.setLocalDescription(await pc.createAnswer());
    emitLocalDescription();
  };

  useEffect(() => {
    let mounted = true;

    (async () => {
      // 1) Captura cámara local
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (!mounted) return;
      localVideo.current.srcObject = stream;

      // 2) Crea socket (una sola vez)
      if (!socketRef.current) {
        socketRef.current = io(SIGNALING_URL, {
          autoConnect: false,
          reconnection: false,
        });
      }

      // 3) Conecta y emite "join" solo una vez
      if (!joinedRef.current) {
        socketRef.current.connect();
        socketRef.current.emit("join", { username, room });
        joinedRef.current = true;
      }

      // 4) Limpia handlers previos y registra una sola vez
      socketRef.current.off("ready");
      socketRef.current.off("data");

      socketRef.current.on("ready", () => {
        // El que ya estaba en la sala recibe 'ready' y envía offer
        createPC();
        sendOffer();
      });

      socketRef.current.on("data", async (data) => {
        const pc = createPC();

        if (data.type === "offer") {
          // evita choque de ofertas si no estás estable
          if (pc.signalingState !== "stable") return;
          await pc.setRemoteDescription(new RTCSessionDescription(data));
          await sendAnswer();

        } else if (data.type === "answer") {
          // solo aplica si tú hiciste offer
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(data));
          }

        } else if (data.type === "candidate") {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          } catch (e) {
            console.error("Error addIceCandidate:", e);
          }
        }
      });
    })();

    // cleanup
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
        // opcional: socketRef.current.disconnect();
      }
      joinedRef.current = false;
    };
  }, [room, username]);

  return (
    <div style={{ textAlign: "center" }}>
      <h3>Usuario: {username} — Sala: {room}</h3>
      <video autoPlay muted playsInline ref={localVideo} width="320" height="240" />
      <video autoPlay playsInline ref={remoteVideo} width="320" height="240" />
    </div>
  );
}
