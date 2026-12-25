# PingRoom

A chat and calling app for friends, built as a side project.

## Features

- Email login, password reset, profile pictures and online / idle / offline status
- Friend requests, private messages and group chats
- Group settings: rename, picture, leave and remove members
- Edit, delete, reply, reactions, pins and typing indicators
- Attachments, voice messages, GIFs, polls, custom emojis and text formatting
- Voice calls, video calls and screen sharing
- Unread badges, notifications and incoming call alerts
- Themes

## Built with

React, TypeScript and Vite (web), Fastify (call server), Electron (desktop), Supabase (database, login, storage, live updates), LiveKit (calls), pnpm and Turborepo.

## Setup

You need Node.js 22, a [Supabase](https://supabase.com) project and a [LiveKit](https://cloud.livekit.io) project. A [GIPHY](https://developers.giphy.com) key is optional.

### 1. Install

```bash
git clone https://github.com/janymedhat-wq/PingRoon.git
cd PingRoon
corepack enable
pnpm install
```

### 2. Set up the database

In the Supabase SQL Editor, run these files from `supabase/` once each, in this order:

1. `schema.sql`
2. `friends.sql`
3. `dm.sql`
4. `chat.sql`
5. `calls.sql`
6. `messages.sql`
7. `profile.sql`
8. `fun.sql`
9. `notify.sql`
10. `groups.sql`
11. `faster.sql`

### 3. Add your keys

`apps/web/.env.local`

```
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_GIPHY_KEY=
```

`apps/api/.env`

```
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
LIVEKIT_URL=
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
```

Never commit these files. Never put a Supabase secret or `service_role` key in the app.

### 4. Run

```bash
pnpm dev
```

This starts the web app at `http://localhost:5173`, the call server on port 4000 and the desktop window.

## Project layout

```
apps/web       React app
apps/api       Call token server
apps/desktop   Electron window
supabase       Database setup files
```

## Status

A hobby project that is no longer in active development. There is no automated test suite, no block or report feature, and messages are not end-to-end encrypted. Review these before letting strangers use it.
