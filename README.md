## SyncDoc - AI-Powered Collaborative Workspace

### Live Demo

Frontend URL: Pending deployment  
Backend API URL: Pending deployment

### Tech Stack

| Layer | Technology | Reason |
| --- | --- | --- |
| Frontend | Next.js 14 + TypeScript | App Router, strong typing, and fast deployment to Vercel |
| UI Styling | Tailwind CSS | Fast iteration with a consistent design system |
| State | Zustand | Lightweight client state for auth, document metadata, and presence |
| Forms | React Hook Form + Zod | Ergonomic forms with runtime validation |
| Realtime Client | Socket.io Client | WebSocket abstraction for collaboration and presence |
| Backend | Node.js + Express + TypeScript | Clear REST + socket architecture in one service |
| Realtime Server | Socket.io | Presence, live ops, and chat event delivery |
| Database | PostgreSQL + Prisma ORM | Relational RBAC modeling and safe typed queries |
| Auth | JWT + refresh tokens in httpOnly cookies | Short-lived access with renewable sessions |
| File Storage | Supabase Storage with Cloudinary fallback | Flexible file upload pipeline for images and PDFs |
| AI | Google Gemini API | Fast streamed document insights |
| Testing | Jest + Supertest | API-level verification for auth, RBAC, and chat |

### Getting Started (Local)

1. Clone the repository and move into it.

```bash
git clone <your-repo-url>
cd syncdoc-monorepo
```

2. Install dependencies for both workspaces.

```bash
npm install
```

3. Configure environment files.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
```

4. Update `backend/.env` with your PostgreSQL, Supabase Storage or Cloudinary, and Gemini credentials.

5. Generate the Prisma client and run migrations.

```bash
npm run prisma:generate --workspace backend
npm run prisma:migrate --workspace backend
```

6. Start the backend and frontend in separate terminals.

```bash
npm run dev --workspace backend
npm run dev --workspace frontend
```

7. Open `http://localhost:3000`.

### Architecture

#### Real-Time Concurrency Approach

SyncDoc uses a server-side Operational Transformation inspired flow with a version counter per document. Each edit operation sent by the client includes the version of the document it was based on. The Socket.io server keeps an in-memory map for each active document containing the current content string, the authoritative version number, the recent operations history, and the connected users. When a new operation arrives and the server version has already advanced, the server transforms the incoming operation against the newer operations before applying it. This keeps concurrent inserts and deletes from corrupting the shared document state. After the transformed operation is applied, the server increments the version and broadcasts the resulting operation to the other connected clients so they can replay it in order. The client keeps editing responsive by applying local changes immediately and then listening for remote operations to stay synchronized. In addition to the socket-driven collaboration path, the frontend sends a periodic full-content `PATCH` request every 3 seconds after edits. That persistence flush acts as a backup save path so the database reflects the latest content even if a socket event is missed or the process restarts.

#### RBAC Database Schema

```mermaid
erDiagram
  User ||--o{ Document : owns
  User ||--o{ DocumentUser : has
  Document ||--o{ DocumentUser : shared_with
  Document ||--o{ Message : contains
  User ||--o{ Message : sends
```

`DocumentUser` is the central permission table and stores the effective role for each `(documentId, userId)` pair using `OWNER`, `EDITOR`, or `VIEWER`. Every protected document endpoint first queries `DocumentUser` in middleware before running business logic. If the row is missing, the user has no access. If the row exists but the role is not one of the allowed roles for that endpoint, the middleware returns a `403 Forbidden` response immediately. Keeping this check in middleware is better than duplicating it inside each route handler because it makes permissions consistent, easier to audit, and much harder to forget when adding new endpoints.

### API Reference

| Method | Path | Auth Required | Role Required | Request Body | Response Shape |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | No | None | `{ name, email, password }` | `{ user, accessToken }` |
| POST | `/api/auth/login` | No | None | `{ email, password }` | `{ user, accessToken }` |
| POST | `/api/auth/refresh` | Cookie | None | `{}` | `{ accessToken }` |
| POST | `/api/auth/logout` | Optional | None | `{}` | `{ success: true }` |
| GET | `/api/auth/me` | Yes | Any authenticated user | None | `{ user }` |
| GET | `/api/documents` | Yes | OWNER, EDITOR, VIEWER | None | `DocumentSummary[]` |
| POST | `/api/documents` | Yes | Authenticated user | `{ title? }` | `Document` |
| GET | `/api/documents/:id` | Yes | OWNER, EDITOR, VIEWER | None | `{ id, title, content, ownerId, members }` |
| PATCH | `/api/documents/:id` | Yes | OWNER, EDITOR | `{ title?, content? }` | `Document` |
| DELETE | `/api/documents/:id` | Yes | OWNER | None | `{ success: true }` |
| POST | `/api/documents/:id/share` | Yes | OWNER | `{ email, role }` | `DocumentMember` |
| PATCH | `/api/documents/:id/members/:userId` | Yes | OWNER | `{ role }` | `DocumentMember` |
| DELETE | `/api/documents/:id/members/:userId` | Yes | OWNER | None | `{ success: true }` |
| GET | `/api/documents/:id/messages` | Yes | OWNER, EDITOR, VIEWER | Query `cursor`, `limit` | `{ messages, nextCursor }` |
| POST | `/api/documents/:id/messages` | Yes | OWNER, EDITOR | `{ content }` | `Message` |
| POST | `/api/documents/:id/upload` | Yes | OWNER, EDITOR | `multipart/form-data` | `Message` |
| POST | `/api/documents/:id/ai` | Yes | OWNER, EDITOR, VIEWER | `{ action, content }` | `text/event-stream` |

### Environment Variables

#### `/backend`

| Name | Description | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for Prisma | `postgresql://postgres:postgres@localhost:5432/syncdoc` |
| `JWT_SECRET` | Secret used to sign access tokens | `super-secret-access-key` |
| `JWT_REFRESH_SECRET` | Secret used to sign refresh tokens | `super-secret-refresh-key` |
| `COOKIE_DOMAIN` | Optional cookie domain in production | `.yourdomain.com` |
| `COOKIE_SAME_SITE` | Cookie same-site policy (`lax`, `none`, `strict`) | `none` |
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | Backend port | `4000` |
| `FRONTEND_URL` | Allowed CORS origin for the frontend | `http://localhost:3000` |
| `FRONTEND_URLS` | Optional comma-separated extra frontend origins | `https://app.example.com,https://preview.example.com` |
| `SUPABASE_URL` | Supabase project URL for Storage uploads | `https://your-project-ref.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key used on the backend | `eyJ...` |
| `SUPABASE_STORAGE_BUCKET` | Public storage bucket for chat uploads | `syncdoc-uploads` |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary cloud name fallback | `demo-cloud` |
| `CLOUDINARY_API_KEY` | Cloudinary API key | `123456789` |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | `replace-me` |
| `GEMINI_API_KEY` | Gemini API key | `AIza...` |
| `GOOGLE_GEMINI_API_KEY` | Alternate Gemini API env name supported by the backend | `AIza...` |
| `GEMINI_MODEL` | Gemini model name for streamed responses | `gemini-2.5-flash` |

#### `/frontend`

| Name | Description | Example |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL for backend REST endpoints | `http://localhost:4000/api` |
| `NEXT_PUBLIC_SOCKET_URL` | Base URL for Socket.io connection | `http://localhost:4000` |

### Deployment Notes

- If frontend and backend are on different domains, set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` to the deployed backend URL.
- Set backend `FRONTEND_URL` to the deployed frontend origin, and use `FRONTEND_URLS` for additional preview/staging origins.
- For cross-site auth cookies over HTTPS, use `NODE_ENV=production` and `COOKIE_SAME_SITE=none`. Leave `COOKIE_DOMAIN` empty unless you specifically need a shared parent domain cookie.

### Known Limitations & Future Improvements

- Replace the in-memory operational state with a CRDT or distributed collaboration engine such as Yjs for multi-instance scale.
- Improve live cursor rendering from positional badges to true in-editor cursor overlays with selection ranges.
- Add stronger offline retry semantics and conflict recovery for uploads, AI requests, and long-lived editing sessions.
- If you use Supabase Storage, keep the bucket public for the current direct URL flow or extend the backend to mint signed download URLs per authorized request.
# SyncDoc-AI-Powered-Collaborative-Workspace
