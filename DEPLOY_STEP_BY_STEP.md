# SyncDoc Deploy Step By Step

## 1. Frontend me sirf ek file edit karo

Open:

`frontend/src/lib/manual-deploy-config.ts`

Important:

- Agar aap direct Supabase mode use karna chahte ho to dono fields blank chhodo
- Yahan `Supabase URL` mat dalo
- Yahan `Gemini API key` mat dalo
- Yahan sirf apne deployed backend ka URL aayega

Yahan apne backend ke URLs dalo:

```ts
export const manualDeployConfig = {
  apiBaseUrl: "https://your-backend-domain.com/api",
  socketBaseUrl: "https://your-backend-domain.com"
};
```

Example:

```ts
export const manualDeployConfig = {
  apiBaseUrl: "https://syncdoc-backend.onrender.com/api",
  socketBaseUrl: "https://syncdoc-backend.onrender.com"
};
```

## 2. Supabase direct mode ke liye SQL run karo

Open:

`supabase/migrations/20260319_000001_syncdoc_direct_mode.sql`

Is file ka SQL Supabase SQL Editor me run karo.

Ye create karega:

- `profiles`
- `documents`
- `document_members`
- `messages`
- RLS policies
- `syncdoc-uploads` storage bucket
- required table grants for logged-in users

## 3. Backend ki `.env` me ye values rakho

Open:

`backend/.env`

Ye section sirf tab chahiye jab aap custom backend bhi chalana chaho.

Production deploy ke liye kam se kam ye set karo:

```env
NODE_ENV=production
FRONTEND_URL=https://syncdocme.netlify.app
COOKIE_SAME_SITE=none
COOKIE_DOMAIN=
SUPABASE_URL=https://ghdrnnamjdztzcjwfcyg.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
GEMINI_API_KEY=your-gemini-api-key
```

Notes:

- `FRONTEND_URL` me apna frontend domain dalo
- `COOKIE_DOMAIN` blank chhod do agar samajh na aaye
- Agar preview ya second frontend URL ho to `FRONTEND_URLS=` me comma se likh sakte ho
- `SUPABASE_URL` aur `SUPABASE_SERVICE_ROLE_KEY` backend me jayenge
- `GEMINI_API_KEY` backend me jayegi
- `DATABASE_URL` ke liye Supabase project ka Postgres connection string use kar sakte ho

## 4. Agar aapke paas sirf Supabase aur Gemini hai

Ab first Supabase slice ke baad ye cheezein custom backend ke bina chal sakti hain:

- login/signup
- dashboard documents
- document sharing
- basic document save
- basic chat and file upload

Ye abhi next slice me migrate honi baaki hain:

- AI / Gemini
- live Socket.IO-style presence
- live collaborative operations

## 5. Maine aapke liye kya ready kar diya hai

- `FRONTEND_URL` ko `https://syncdocme.netlify.app` ke hisaab se prepare kar diya
- `render.yaml` add kar diya, agar aap later custom backend rakhna chaho
- direct Supabase mode ke liye SQL migration add kar di

## 6. Backend deploy karo

Ye step optional hai. Sirf tab use karo jab aap custom backend bhi deploy karna chaho.

Render use karna ho to:

1. Repo ko Render se connect karo
2. Root me jo `render.yaml` hai usse Blueprint create karo
3. Render jo secret fields maange, unme values dalo:
   `DATABASE_URL`
   `SUPABASE_SERVICE_ROLE_KEY`
   `GEMINI_API_KEY`
   `GOOGLE_GEMINI_API_KEY`

`DATABASE_URL` ke liye:

- Supabase dashboard open karo
- Project Settings -> Database ya Connection String section me jao
- PostgreSQL connection string copy karke Render me `DATABASE_URL` me paste karo

Backend deploy hone ke baad check karo:

`https://your-backend-domain.com/api/health`

Agar response aa raha hai, backend theek hai.

## 7. Frontend deploy karo

Frontend deploy se pehle confirm karo ki:

- direct Supabase mode ke liye `frontend/src/lib/manual-deploy-config.ts` me dono fields blank hain
- `NEXT_PUBLIC_SUPABASE_URL` aur `NEXT_PUBLIC_SUPABASE_ANON_KEY` set hain

Example:

```ts
export const manualDeployConfig = {
  apiBaseUrl: "",
  socketBaseUrl: ""
};
```

## 8. Login/signup fail ho to sabse pehle ye check karo

1. `apiBaseUrl` sahi hai ya nahi
2. Direct Supabase mode me `apiBaseUrl` aur `socketBaseUrl` blank hain ya nahi
3. `NEXT_PUBLIC_SUPABASE_URL` aur `NEXT_PUBLIC_SUPABASE_ANON_KEY` sahi hain ya nahi
4. Supabase SQL migration run hui ya nahi
5. Browser console me RLS ya table missing error aa raha hai ya nahi

## 9. Quick formula

- Frontend URL: `https://syncdocme.netlify.app`
- Direct Supabase mode: `apiBaseUrl=""` and `socketBaseUrl=""`
- Custom backend mode: `apiBaseUrl=https://your-backend-domain.com/api`
- Custom backend mode: `socketBaseUrl=https://your-backend-domain.com`
