# 🎥 LAN Video Call Project using Python, React, and WebRTC

This project implements a **one-to-one (P2P) video call application** using:
- **Flask-SocketIO** (Python) as the signaling server  
- **React.js** as the client application  
- **WebRTC** for real-time audio and video transmission  

It works entirely on a **local area network (LAN)** without the need for external servers — ideal for lab environments, demos, or educational setups.

---

## 🧩 Project Structure

```
videoyvoz/
├── server.py                 # Flask-SocketIO signaling server (Python)
└── webrtc-demo/              # React client
    ├── src/
    │   ├── screens/
    │   │   ├── HomeScreen.js
    │   │   ├── CallScreen.js
    │   │   └── RouteList.js
    │   ├── App.js
    │   └── index.js
    └── package.json
```

---

## ⚙️ Requirements

### Server (Python)
- Python 3.10 or later  
- Flask  
- Flask-SocketIO  
- gevent  

Install dependencies:
```bash
pip install flask flask-socketio gevent
```

### Client (React)
- Node.js 18+  
- npm (comes with Node)

Install dependencies:
```bash
npm install
```

---

## 🚀 How to Run the Project

### 1️⃣ Start the signaling server

On the **main computer (server)**:

```bash
cd C:\Users\franc\OneDrive\Escritorio\VideoyVoz
python server.py
```

Expected output:
```
* Running on http://0.0.0.0:9000
```

---

### 2️⃣ Start the React clients

On **each computer** that will join the call:

```bash
cd C:\videoyvoz\webrtc-demo
npm start
```

This will open:
```
http://localhost:3000
```

---

## 🌐 Network Configuration

- Both computers must be connected to the **same Wi-Fi network**.  
- The server machine must have its network profile set to **Private**.  
- If the server IP changes, update the following line in `src/screens/CallScreen.js`:

```javascript
const SIGNALING_URL = "http://<SERVER_LOCAL_IP>:9000";
```

Example:
```javascript
const SIGNALING_URL = "http://192.168.100.16:9000";
```

To find your local IP address:
```bash
ipconfig
```

---

## 🧠 Usage

1. Run the signaling server (`python server.py`).
2. Start the React app on each client (`npm start`).
3. Open `http://localhost:3000` in each browser.
4. Enter:
   - Different usernames for each computer (e.g. “Franco”, “Valeria”).
   - The same room name (e.g. “demo”).
5. Click **Join**.
6. Allow camera and microphone access.
7. Both local and remote video feeds should appear.
8. If there’s no audio, click **Enable Audio**.

---

## 🛠️ Troubleshooting

| Issue | Possible Cause / Fix |
|--------|-----------------------|
| No connection | Flask server not running or wrong IP in `SIGNALING_URL` |
| Remote video not visible | Firewall blocking or duplicate offer/answer exchange |
| No audio | Mic permission denied; click “Enable Audio” button |
| “joined room” printed twice | Remove `<React.StrictMode>` from `index.js` |
| IP changes each session | Run `ipconfig` and update `SIGNALING_URL` |

---

## 🧹 Stopping the Application

In each terminal:
```
Ctrl + C
```
If prompted with:
```
Terminate batch job (Y/N)?
```
type **Y** and press Enter.

---

## 📘 Credits

**Author:** Franco Castro Chaves  
**University of Costa Rica – Data Transmission Laboratory**

Based on WebRTC architecture with Flask-SocketIO and React.  
Modified and documented for academic and demonstrative use.

---

## 📄 License

This project is distributed for educational purposes.  
You are free to modify, share, and adapt it with proper attribution.
