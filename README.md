# Realtime Rooms Chat

A simple web-based chat application that supports **multiple rooms**, **unique usernames**, and **real-time messaging** over **WebSockets (Socket.IO)**.

## Features

- Join or create chat rooms
- Unique username check (no impersonation / duplicates)
- Live messages with timestamps
- Basic text formatting: `*italic*`, `**bold**`, and hyperlinks
- Online user counter per room
- Message history (last 100 per room)
- Notifications when the tab is in the background
- Responsive layout

## Quick Start

1. **Install Node.js** (v18+ recommended).
2. Extract this project and open a terminal in the project folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open the app in your browser:
   - http://localhost:3000

> The server serves the `public/` folder and hosts a Socket.IO endpoint.

## Project Structure

```
chat-app/
├── public/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── server.js          # Express + Socket.IO server
├── package.json
└── README.md
```

## Security & Validation

- Usernames must match `^[A-Za-z0-9_.-]{3,18}$` and are enforced unique (case-insensitive).
- Messages are length-limited, control characters are stripped server-side.
- Client escapes HTML, only allows minimal formatting (**bold**, *italic*, links).
- Usernames are bound to a socket; users cannot masquerade as others.

## Notes

- Data is stored **in-memory** for simplicity (suitable for an assignment). For production, use a database and proper auth.
- If you deploy behind HTTPS, the Notification API works better and link targets open securely.
