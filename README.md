# MeetSpace — High-Quality Video Conferencing Solution

MeetSpace is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** real-time video conferencing and virtual collaboration platform built on the strict **MVC (Model-View-Controller)** architecture with **Socket.IO** signaling and browser-native **WebRTC**.

---

## Features by Role

### User (`user`)
- Register and log in securely with JWT authentication.
- **Instant Meetings**: Create a live room in one click with an auto-generated unique Meeting ID (`MS-XXXX-XXXX`) and shareable invitation link.
- **Schedule Meetings**: Plan future conferences with title, agenda, date/time, duration, optional passcode, guest-access toggle, waiting-room approval toggle, and email invitations to registered users.
- **Live Meeting Room**:
  - Real-time audio & video via WebRTC peer connections.
  - Microphone mute/unmute and camera on/off controls.
  - Screen sharing (`getDisplayMedia`) across participants.
  - Real-time meeting chat (persisted in MongoDB).
  - File sharing (uploaded via `multer` to `server/uploads` and downloadable by participants).
  - Raise hand and quick emoji reactions.
  - **Host Controls**: Approve or reject waiting-room join requests, mute or remove participants, and end the meeting for everyone.
- **Meeting History & Details**: Search, filter, paginate, and inspect past participant logs, saved chat transcripts, and shared files.
- **Notifications & Profile**: In-app notification bell/page for meeting invites and join requests; edit profile name and avatar.

### Guest (`guest`, unauthenticated)
- Join any guest-enabled meeting using its Meeting ID or shareable invite link (`/join/:meetingCode`).
- Pre-join audio/video device preview before entering.
- Enters the **Waiting Room** when host approval is enabled and automatically joins once admitted by the host.
- Participate in audio/video, screen sharing, live chat, and file sharing.

### Admin (`admin`, seeded)
- Dedicated Admin Overview dashboard with platform statistics (total/active users, live/scheduled/ended meetings, shared files, chat messages).
- **Manage Users**: Search, filter by role, activate/deactivate accounts, and delete users.
- **All Meetings**: Monitor all platform meetings, view details/logs, force-end live meetings, or delete meeting records.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, Socket.IO Client, Browser WebRTC API
- **Backend**: Node.js, Express.js (ES Modules), Mongoose (MongoDB), Socket.IO, JWT (`jsonwebtoken`), `bcryptjs`, `multer`
- **Database**: MongoDB

---

## Folder Structure & MVC Architecture

```text
StarterPack/
├── .gitignore
├── README.md
├── server/                         # Backend (Node + Express + Socket.IO)
│   ├── config/db.js                # MongoDB connection helper
│   ├── models/                     # [M] Mongoose Schemas & Models
│   │   ├── User.js
│   │   ├── Meeting.js
│   │   ├── Participant.js
│   │   ├── ChatMessage.js
│   │   ├── SharedFile.js
│   │   └── Notification.js
│   ├── controllers/                # [C] Business logic & DB operations
│   │   ├── authController.js
│   │   ├── meetingController.js
│   │   ├── participantController.js
│   │   ├── chatController.js
│   │   ├── fileController.js
│   │   ├── notificationController.js
│   │   └── adminController.js
│   ├── routes/                     # URL -> Controller mappings
│   │   ├── authRoutes.js
│   │   ├── meetingRoutes.js
│   │   ├── participantRoutes.js
│   │   ├── chatRoutes.js
│   │   ├── fileRoutes.js
│   │   ├── notificationRoutes.js
│   │   └── adminRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js       # protect, optionalProtect, authorize(...roles)
│   │   ├── errorMiddleware.js      # notFound, errorHandler
│   │   └── uploadMiddleware.js     # multer disk upload config
│   ├── socket/meetingSocket.js     # Real-time WebRTC signaling & room events
│   ├── uploads/                    # Uploaded meeting files
│   ├── utils/generateToken.js      # JWT helper
│   ├── app.js                      # Express app & route mounting
│   ├── server.js                   # HTTP + Socket.IO bootstrap
│   └── seed.js                     # Database seed script
└── client/                         # Frontend (React + Vite + Tailwind)
    └── src/
        ├── services/               # Axios API layer & Socket.IO client
        ├── context/AuthContext.jsx # Global auth state
        ├── components/             # Reusable UI components
        ├── layouts/DashboardLayout.jsx
        ├── pages/                  # [V] React Views
        └── App.jsx                 # Role-protected routes
```

---

## Setup Instructions

1. **Ensure MongoDB is running** locally on `mongodb://localhost:27017` (or set a MongoDB Atlas URI).
2. **Configure environment files**:
   - Copy `server/.env.example` to `server/.env` and verify `MONGO_URI`, `JWT_SECRET`, `PORT=5000`, and `CLIENT_URL=http://localhost:5173`.
   - Copy `client/.env.example` to `client/.env` and verify `VITE_API_URL=http://localhost:5000/api` and `VITE_SOCKET_URL=http://localhost:5000`.
3. **Install dependencies**:
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
4. **Seed sample data** (1 admin, 2 users, sample live/scheduled/ended meetings, chats, notifications):
   ```bash
   cd server && npm run seed
   ```
5. **Run both servers**:
   ```bash
   # Terminal 1 (Backend)
   cd server && npm run dev

   # Terminal 2 (Frontend)
   cd client && npm run dev
   ```
6. Open `http://localhost:5173` in your browser.

---

## Seeded Login Accounts

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | System Admin | `admin@meetspace.com` | `Admin@123` |
| **User (Host)** | Alex Morgan | `alex@meetspace.com` | `User@123` |
| **User** | Priya Sharma | `priya@meetspace.com` | `User@123` |

- Sample Live Meeting ID: `MS-1001-2026`
- Sample Scheduled Meeting ID (Passcode `1234`): `MS-2040-8812`

---

## REST API Endpoints

| Method | URL | Access | Controller |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `registerUser` |
| `POST` | `/api/auth/login` | Public | `loginUser` |
| `GET` | `/api/auth/me` | Logged-in | `getUserProfile` |
| `PUT` | `/api/auth/me` | Logged-in | `updateUserProfile` |
| `GET` | `/api/meetings` | Logged-in | `getMeetings` |
| `GET` | `/api/meetings/stats` | Logged-in | `getMeetingStats` |
| `GET` | `/api/meetings/code/:meetingCode` | Public (optional auth) | `getMeetingByCode` |
| `GET` | `/api/meetings/:id` | Host / Invited / Participant / Admin | `getMeetingById` |
| `POST` | `/api/meetings` | Logged-in | `createMeeting` |
| `PUT` | `/api/meetings/:id` | Host / Admin | `updateMeeting` |
| `PATCH` | `/api/meetings/:id/start` | Host / Admin | `startMeeting` |
| `PATCH` | `/api/meetings/:id/end` | Host / Admin | `endMeeting` |
| `DELETE` | `/api/meetings/:id` | Host / Admin | `deleteMeeting` |
| `POST` | `/api/participants/join` | Public / Logged-in | `requestJoinMeeting` |
| `GET` | `/api/participants/status/:participantId` | Participant / Guest Token | `getParticipantStatus` |
| `GET` | `/api/participants/meeting/:meetingId` | Host / Admitted / Admin | `getMeetingParticipants` |
| `PATCH` | `/api/participants/:id/approve` | Host / Admin | `approveParticipant` |
| `PATCH` | `/api/participants/:id/reject` | Host / Admin | `rejectParticipant` |
| `PATCH` | `/api/participants/:id/remove` | Host / Admin | `removeParticipant` |
| `PATCH` | `/api/participants/:id/leave` | Participant / Guest Token | `leaveMeeting` |
| `GET` | `/api/chats/meeting/:meetingId` | Host / Admitted / Admin | `getMeetingChats` |
| `POST` | `/api/chats/meeting/:meetingId` | Host / Admitted | `sendChatMessage` |
| `GET` | `/api/files/meeting/:meetingId` | Host / Admitted / Admin | `getMeetingFiles` |
| `POST` | `/api/files/meeting/:meetingId` | Host / Admitted | `uploadMeetingFile` |
| `DELETE` | `/api/files/:id` | Uploader / Host / Admin | `deleteMeetingFile` |
| `GET` | `/api/notifications` | Logged-in | `getMyNotifications` |
| `PATCH` | `/api/notifications/read-all` | Logged-in | `markAllNotificationsRead` |
| `PATCH` | `/api/notifications/:id/read` | Logged-in | `markNotificationRead` |
| `DELETE` | `/api/notifications/:id` | Logged-in | `deleteNotification` |
| `GET` | `/api/admin/overview` | Admin | `getAdminOverview` |
| `GET` | `/api/admin/users` | Admin | `getAllUsers` |
| `PATCH` | `/api/admin/users/:id/status` | Admin | `toggleUserStatus` |
| `DELETE` | `/api/admin/users/:id` | Admin | `deleteUser` |

---

## Screenshots

- `[Screenshot Placeholder: User Dashboard & Quick Join]`
- `[Screenshot Placeholder: Pre-Join Lobby & Guest Waiting Room]`
- `[Screenshot Placeholder: Live Video Room with Chat, File Sharing & Host Approval]`
- `[Screenshot Placeholder: Admin Overview & User Management]`
