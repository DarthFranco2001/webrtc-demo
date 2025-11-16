import { useState } from "react";
import { Link } from "react-router-dom";

export default function HomeScreen() {
  const [username, setUsername] = useState("");
  const [room, setRoom] = useState("");

  return (
    <form style={{ display: "flex", flexDirection: "column", width: 240, margin: "40px auto", gap: 8 }}>
      <input placeholder="Usuario" value={username} onChange={(e) => setUsername(e.target.value)} />
      <input placeholder="Sala" value={room} onChange={(e) => setRoom(e.target.value)} />
      <Link to={`/call/${encodeURIComponent(username)}/${encodeURIComponent(room)}`}>
        <button type="button" style={{ marginTop: 8 }}>Unirse</button>
      </Link>
    </form>
  );
}
