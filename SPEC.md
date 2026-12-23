# PingRoom — Complete System Design & Implementation Specification

> **Product:** PingRoom  
> **Tagline:** Connect. Chat. Meet.  
> **Purpose:** A Discord-inspired, desktop-first communication platform with communities, text channels, direct messages, presence, voice rooms, video meetings, screen sharing, and moderation.  
> **Architecture:** Turborepo + pnpm + TypeScript monorepo, Electron desktop client, React web client, Fastify API, PostgreSQL, and LiveKit/WebRTC media.  
>
> This file is the single source of truth for implementation. Treat it as a living engineering contract. Features marked as planned are not implemented merely because they appear here. Update this document when an architectural decision changes.

---

## 1. Product vision

PingRoom combines persistent community chat with one-click voice and video communication. It should feel familiar to users of Discord without copying its branding, icons, assets, or exact visual design.

### Product principles

1. **Chat first:** messages are persistent, fast, searchable, and recover correctly after reconnects.
2. **Calls are easy:** users can join a voice/video room without navigating a complicated setup flow.
3. **Security by default:** every protected server operation is authorized on the backend.
4. **Real implementation over fake UI:** buttons must work, loading/error states must exist, and data must persist where promised.
5. **One domain, multiple clients:** desktop and web clients share domain contracts and reusable UI, but platform-specific code stays isolated.
6. **Modular monolith first:** avoid premature microservices. Split services only when measured operational needs justify it.
7. **Observable and testable:** important behavior has tests, structured logs, and useful diagnostics.
8. **Accessibility:** keyboard navigation, visible focus, readable contrast, semantic labels, and reduced-motion support are requirements.

### Target users

- Friends and small groups that need private chat and calls.
- Communities organized around projects, study, gaming, or shared interests.
- Teams that need channels, direct messages, and quick meetings.
- Community owners and moderators who need reliable membership and moderation controls.

### MVP scope

The first complete MVP should include:

- Account registration/login or a selected authentication provider.
- Profile with display name and avatar.
- Create, join, leave, and switch communities (servers).
- Community membership and owner/moderator/member permissions.
- Text and voice channels.
- Persistent channel messages with cursor pagination.
- Edit/delete own messages; moderator deletion according to policy.
- Direct conversations and persistent DMs.
- Basic online/offline presence and unread indicators.
- Voice/video meetings using LiveKit.
- Microphone/camera controls, participant list, screen sharing, and leave.
- Invite links with expiry/revocation and optional use limits.
- Block/report and basic moderation.
- Desktop packaging, error states, tests, and deployment instructions.

### Explicitly out of MVP

Do not attempt these before the MVP is stable:

- Writing a custom SFU/media server.
- End-to-end encrypted group calls.
- Large-scale webinar infrastructure.
- Recording by default.
- AI transcription/summaries.
- Payments, marketplace, complex bots, or federation.
- Elaborate permissions that cannot be explained or tested.
- Microservices solely for architectural fashion.

---

## 2. Technology decisions

Use compatible, pinned versions and commit the lockfile. Do not blindly upgrade every dependency independently.

| Concern | Choice | Responsibility |
|---|---|---|
| Monorepo | Turborepo + pnpm workspaces | Task graph, builds, caching, workspace dependencies |
| Language | TypeScript strict mode | Shared language and contracts |
| Desktop | Electron | Windows desktop shell and native integrations |
| Renderer | React + Vite | Desktop renderer and web client |
| Styling | Tailwind CSS + shared design tokens | Visual consistency |
| API | Node.js + Fastify | Application HTTP API and authorized application events |
| Validation | Zod | Runtime validation at API boundaries |
| Database | PostgreSQL | Durable product data |
| ORM/migrations | Prisma | Database access and schema migrations |
| Media | LiveKit + WebRTC | Real-time audio, video, and screen sharing |
| App realtime | WebSocket, initially Fastify-compatible gateway | Message/presence/notification events; not media transport |
| Cache/pub-sub | Redis only when needed | Cross-instance presence, rate limiting, fanout |
| Unit tests | Vitest | Pure logic, components, and API tests |
| E2E | Playwright plus suitable Electron test harness | User flows |
| Local services | Docker Compose | PostgreSQL and optional Redis/LiveKit |
| CI | GitHub Actions or equivalent | Lint, typecheck, tests, build, security checks |

### Important media distinction

- HTTP API handles durable operations: users, communities, channels, messages, invitations, and media-token requests.
- Application WebSocket carries lightweight events: message-created, presence, notifications, and invalidation events.
- LiveKit/WebRTC carries audio/video tracks.
- PostgreSQL is the durable source of truth.
- Do not stream raw audio/video through Fastify or a custom chat WebSocket.

### Why LiveKit

LiveKit provides a media server using an SFU architecture. PingRoom owns the product experience, authorization rules, persistence, UI, and application logic. A provider adapter isolates the rest of the app from the media SDK.

Do not place LiveKit API secrets in the desktop renderer, browser bundle, or repository. The backend issues short-lived, room-scoped tokens after authorization.

---

## 3. Monorepo architecture

### Proposed repository tree

```text
pingroom/
├── apps/
│   ├── desktop/
│   │   ├── src/
│   │   │   ├── main/                 # Electron main process
│   │   │   ├── preload/              # Narrow typed bridge
│   │   │   └── renderer/
│   │   │       ├── app/
│   │   │       ├── components/
│   │   │       ├── features/
│   │   │       │   ├── auth/
│   │   │       │   ├── communities/
│   │   │       │   ├── channels/
│   │   │       │   ├── chat/
│   │   │       │   ├── direct-messages/
│   │   │       │   ├── friends/
│   │   │       │   ├── presence/
│   │   │       │   ├── meetings/
│   │   │       │   ├── notifications/
│   │   │       │   └── settings/
│   │   │       ├── hooks/
│   │   │       ├── stores/
│   │   │       └── styles/
│   │   ├── package.json
│   │   └── README.md                 # Optional later; root README remains source of truth
│   ├── web/
│   │   ├── src/
│   │   └── package.json
│   ├── api/
│   │   ├── src/
│   │   │   ├── app.ts
│   │   │   ├── server.ts
│   │   │   ├── config/
│   │   │   ├── plugins/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── communities/
│   │   │   │   ├── memberships/
│   │   │   │   ├── channels/
│   │   │   │   ├── messages/
│   │   │   │   ├── conversations/
│   │   │   │   ├── invitations/
│   │   │   │   ├── meetings/
│   │   │   │   ├── moderation/
│   │   │   │   ├── notifications/
│   │   │   │   └── health/
│   │   │   ├── realtime/
│   │   │   ├── lib/
│   │   │   └── tests/
│   │   └── package.json
│   └── admin/                        # Optional internal admin UI, not required for MVP
├── packages/
│   ├── ui/                           # Shared accessible React design system
│   ├── shared-types/                 # Serializable domain/API/event types
│   ├── validation/                   # Shared Zod request schemas
│   ├── api-client/                   # Typed HTTP client and error normalization
│   ├── meeting-core/                 # Pure meeting state machine and helpers
│   ├── realtime-client/              # LiveKit adapter, SDK events, lifecycle
│   ├── config-eslint/
│   └── config-typescript/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── infra/
│   ├── docker-compose.yml
│   ├── docker/
│   ├── deployment/
│   └── runbooks/
├── scripts/
├── tests/
│   ├── e2e/
│   └── fixtures/
├── .github/workflows/
├── .env.example
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
└── README.md
```

This tree is the target, not a requirement to create every folder empty on day one. Create packages when a real consumer exists. Do not add placeholder services that are never used.

### Package boundaries

- `shared-types`: serializable contracts only; no React, Electron, database, or SDK imports.
- `validation`: Zod schemas for runtime payload validation. Server validation remains mandatory even when the client uses the same schema.
- `api-client`: HTTP requests, auth handling, pagination helpers, typed errors. No UI.
- `meeting-core`: pure state transitions and participant/layout helpers. No DOM, React, network, Electron, or database.
- `realtime-client`: LiveKit SDK integration behind a small PingRoom-specific interface.
- `ui`: reusable presentational components and tokens. No API/database calls.
- `apps/api`: source of truth for authorization, durable writes, and media-token issuance.
- `apps/desktop`: Electron main/preload plus renderer; no privileged Node access in renderer.
- `apps/web`: browser client; never import Electron-only modules.

Avoid circular package dependencies. Use explicit workspace dependencies. A package must not import from an app.

### Root package scripts (target)

```json
{
  "private": true,
  "packageManager": "pnpm@<pinned-version>",
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "test:e2e": "turbo test:e2e",
    "format": "prettier --write .",
    "format:check": "prettier --check ."
  },
  "devDependencies": {
    "turbo": "<pinned-version>",
    "typescript": "<pinned-version>",
    "prettier": "<pinned-version>"
  }
}
```

Replace placeholders with versions compatible with the selected toolchain. Do not paste this sample without ensuring all scripts and dependencies exist.

### pnpm-workspace.yaml (target)

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

### Turborepo task intent

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", "build/**", ".next/**"]
    },
    "lint": {
      "dependsOn": ["^lint"]
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

Adapt outputs to the actual frameworks. Do not cache persistent development servers. Ensure environment variables affecting builds are represented in Turbo configuration and secrets are not accidentally cached or logged.

---

## 4. System architecture

```mermaid
flowchart TB
  subgraph Clients
    DESK[Electron Desktop]
    WEB[React Web Client]
  end

  subgraph Shared["Shared workspace packages"]
    UI[UI]
    TYPES[Types + Zod contracts]
    API_CLIENT[Typed API Client]
    MEETING[Meeting Core]
    RTC[Realtime Client Adapter]
  end

  DESK --> UI
  WEB --> UI
  DESK --> API_CLIENT
  WEB --> API_CLIENT
  DESK --> RTC
  WEB --> RTC
  DESK --> MEETING
  WEB --> MEETING
  API_CLIENT --> API[Fastify Modular Monolith]
  API --> DB[(PostgreSQL)]
  API -. optional shared state .-> REDIS[(Redis)]
  API --> TOKENS[Short-lived LiveKit Token]
  RTC --> SFU[LiveKit SFU]
  SFU <--> TURN[ICE / TURN / Relay path]
```

### API modules

Each module should have clear routes, schema validation, service/business logic, and persistence access. Avoid putting the entire backend into one route file.

- `auth`: login/register/logout/session.
- `users`: profiles, settings, safe public profile data.
- `communities`: create/update/archive/list.
- `memberships`: join/leave, roles, bans, membership checks.
- `channels`: create/update/archive/list and access policy.
- `messages`: send/edit/delete/list and idempotency.
- `conversations`: direct conversation membership and DMs.
- `invitations`: create/redeem/revoke/expire.
- `meetings`: metadata, access checks, token issuance, lifecycle.
- `moderation`: reports, blocks, mutes, kicks, bans, audit events.
- `notifications`: unread counts and user notifications.
- `health`: liveness/readiness without sensitive information.

### Modular monolith rule

Initially deploy one API application and one database. Keep module boundaries inside the codebase. Add a worker or separate service only when there is a real workload (e.g. reliable notification delivery, media processing, or search indexing) and a clear operational reason.

---

## 5. Core domain model and database design

Use PostgreSQL as the durable source of truth. Use Prisma migrations. All IDs should be opaque UUIDs or another consistent non-guessable identifier. Store timestamps in UTC.

### Main entities

#### User
- `id`
- `handle` (unique normalized username)
- `displayName`
- `avatarKey` (optional object-storage key)
- `bio` (optional bounded text)
- `createdAt`, `updatedAt`
- `disabledAt` (nullable)
- Optional provider identity mapping in a separate table

Do not expose private email addresses or authentication provider IDs in public user payloads.

#### Session / Identity
Use a maintained authentication library or identity provider where possible. Store only the session/provider records needed by the selected implementation. Never store raw passwords. If local passwords are supported, use a modern password hashing algorithm and reviewed implementation.

#### Community
- `id`
- `name`
- `slug` (unique according to normalization policy)
- `ownerId`
- `iconKey` (optional)
- `description` (optional)
- `createdAt`, `updatedAt`, `archivedAt`

#### CommunityMember
- `communityId`
- `userId`
- `role`: `OWNER`, `MODERATOR`, `MEMBER` for MVP
- `joinedAt`
- `mutedUntil`, `bannedAt` (where appropriate)
- Unique `(communityId, userId)`

Use explicit role/permission helpers. Never accept a role from a client without checking the actor's authority.

#### Channel
- `id`
- `communityId`
- `name`
- `type`: `TEXT` or `VOICE`
- `topic` (optional)
- `position`
- `createdAt`, `updatedAt`, `archivedAt`
- Optional future channel-level permission settings

Index `(communityId, position)`.

#### Message
- `id`
- `channelId`
- `authorId`
- `body`
- `createdAt`
- `editedAt`
- `deletedAt`
- `clientRequestId` / idempotency key
- Optional `replyToMessageId` for later replies

Index `(channelId, createdAt, id)`. Bound body length. Render as plain text or sanitized supported markup; never render arbitrary HTML. Use cursor pagination, not offset pagination for long histories.

#### DirectConversation
- `id`
- `createdAt`
- `lastMessageAt` (optional)

#### DirectConversationMember
- `conversationId`
- `userId`
- `joinedAt`
- Unique `(conversationId, userId)`

#### DirectMessage
- `id`
- `conversationId`
- `authorId`
- `body`
- `createdAt`
- `editedAt`
- `deletedAt`
- `clientRequestId`

Every read and write must verify that the requesting user is an active member of the conversation.

#### Invitation
- `id`
- `communityId`
- `createdByUserId`
- `tokenHash`
- `expiresAt`
- `maxUses`
- `useCount`
- `revokedAt`
- `createdAt`

Generate a high-entropy secret token and store only its hash. Make use-count updates atomic and enforce expiry/revocation server-side.

#### Meeting
- `id`
- `hostUserId`
- `communityId` (optional)
- `channelId` (optional)
- `providerRoomName`
- `status`: `CREATED`, `ACTIVE`, `ENDED`
- `startedAt`, `endedAt`
- `createdAt`
- Optional title and scheduled time

Never persist media access tokens. Generate them on demand and let them expire.

#### Other entities
- `Friendship` or `FriendRequest` if a friend graph is implemented.
- `UserBlock` for blocking.
- `Report` for abuse/moderation.
- `Attachment` for metadata of files in object storage.
- `Notification` for durable user notifications where needed.
- `AuditEvent` for security-sensitive moderation and ownership actions.
- `ReadState` for per-user last-read message position/unread calculation if required.

### Relationships

```mermaid
erDiagram
  USER ||--o{ COMMUNITY_MEMBER : joins
  COMMUNITY ||--o{ COMMUNITY_MEMBER : contains
  COMMUNITY ||--o{ CHANNEL : owns
  CHANNEL ||--o{ MESSAGE : contains
  USER ||--o{ MESSAGE : authors
  USER ||--o{ DIRECT_CONVERSATION_MEMBER : participates
  DIRECT_CONVERSATION ||--o{ DIRECT_CONVERSATION_MEMBER : has
  DIRECT_CONVERSATION ||--o{ DIRECT_MESSAGE : contains
  USER ||--o{ DIRECT_MESSAGE : authors
  COMMUNITY ||--o{ INVITATION : has
  USER ||--o{ MEETING : hosts
  USER ||--o{ REPORT : submits
```

### Database rules

- Use foreign keys and transactions for related mutations.
- Add unique constraints for normalized handles, membership pairs, and idempotency keys.
- Add indexes based on real query patterns.
- Keep ephemeral presence out of permanent tables except minimal last-seen data if required.
- Define deletion/retention rules for messages, accounts, logs, reports, and backups.
- Keep large binaries out of message rows; store them in object storage and keep metadata in PostgreSQL.
- Add tests for a fresh database migration and upgrade migrations.

---

## 6. Authentication, authorization, and roles

### Authentication

Prefer a maintained auth solution. Decide whether the initial product uses email/password, OAuth, or both before implementation. Secure browser sessions with HTTP-only, Secure, SameSite cookies where appropriate. Protect cookie-authenticated mutations against CSRF. Revoke sessions on logout and relevant account security events.

### Authorization model

Authorization must be checked on the server for every protected operation. The presence of a button in the UI is not authorization.

Baseline roles:

- **Owner:** full community control, ownership transfer/deletion policy, roles, invitations, channel management.
- **Moderator:** member moderation and content moderation within configured policy.
- **Member:** use permitted channels and features.
- **Guest/non-member:** no community data unless an explicitly public feature allows it.

Permission checks should use helpers such as `canReadChannel`, `canSendMessage`, `canManageMembers`, and `canJoinMeeting`. Keep policy logic testable and independent from route handlers.

### Security invariants

- Changing an ID in a request never grants access.
- A DM is visible only to conversation members.
- A private channel is visible only to authorized members.
- A media token is scoped to one room and least-privilege grants.
- The client never receives database credentials or media provider secrets.
- Realtime events are emitted only to authorized subscribers.
- Moderation and ownership changes are auditable.

---

## 7. API design

Version application endpoints under `/v1`. Use JSON, consistent errors, runtime validation, bounded request sizes, rate limits, and cursor pagination.

### Error format

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action.",
    "requestId": "req_example"
  }
}
```

Do not expose stack traces, SQL, secrets, or infrastructure internals in public error responses.

### Auth and profile

- `POST /v1/auth/register` — register, if enabled.
- `POST /v1/auth/login` — authenticate.
- `POST /v1/auth/logout` — revoke session.
- `GET /v1/me` — current user's safe profile.
- `PATCH /v1/me` — update allowed profile/settings fields.

### Communities and members

- `GET /v1/communities`
- `POST /v1/communities`
- `GET /v1/communities/:communityId`
- `PATCH /v1/communities/:communityId`
- `DELETE /v1/communities/:communityId` — implement a clear archive/deletion policy.
- `GET /v1/communities/:communityId/members?cursor=&limit=`
- `PATCH /v1/communities/:communityId/members/:userId` — authorized role/moderation action.
- `DELETE /v1/communities/:communityId/members/:userId` — kick/remove if permitted.
- `POST /v1/communities/:communityId/leave`

### Channels

- `GET /v1/communities/:communityId/channels`
- `POST /v1/communities/:communityId/channels`
- `PATCH /v1/channels/:channelId`
- `DELETE /v1/channels/:channelId` — archive according to policy.

### Messages

- `GET /v1/channels/:channelId/messages?before=<cursor>&limit=<n>`
- `POST /v1/channels/:channelId/messages`
- `PATCH /v1/messages/:messageId`
- `DELETE /v1/messages/:messageId`

Use an idempotency key for sends. Retrying the same request must not create duplicate messages. Validate author ownership or moderator authority for edits/deletes.

### Direct conversations

- `GET /v1/conversations`
- `POST /v1/conversations` — find/create conversation according to membership policy.
- `GET /v1/conversations/:conversationId/messages?before=&limit=`
- `POST /v1/conversations/:conversationId/messages`
- `PATCH /v1/direct-messages/:messageId`
- `DELETE /v1/direct-messages/:messageId`

Check membership on every request and enforce block policy.

### Invitations

- `POST /v1/communities/:communityId/invitations`
- `POST /v1/invitations/:token/accept`
- `DELETE /v1/invitations/:invitationId`

Tokens must be unguessable, hashed at rest, revocable, and expiry/use-limit checked atomically.

### Meetings and media

- `POST /v1/meetings`
- `GET /v1/meetings/:meetingId`
- `POST /v1/meetings/:meetingId/token`
- `POST /v1/meetings/:meetingId/end`
- `GET /v1/meetings/history?cursor=&limit=`

The token route must authenticate the caller, verify room access, and issue a short-lived LiveKit token with room-specific grants. Do not allow clients to choose arbitrary provider grants or room identities.

### Moderation and safety

- `POST /v1/reports`
- `GET /v1/moderation/reports` — authorized moderators/admins only.
- `PATCH /v1/moderation/reports/:reportId`
- `POST /v1/users/:userId/block`
- `DELETE /v1/users/:userId/block`

Exact routes may evolve, but permissions, audit events, and abuse limits are mandatory before public launch.

### API conventions

- Limit page size, for example default 50 and maximum 100; tune based on tests.
- Use opaque cursors based on stable ordering.
- Return ISO timestamps.
- Use request IDs for correlation.
- Apply rate limits to auth, messages, invitations, uploads, and token issuance.
- Validate all input at the server boundary.
- Use transactions for membership changes and invitation redemption.
- Do not return provider secrets or private profile fields.
- Document API contracts in code and tests.

---

## 8. Application realtime events

Use a WebSocket gateway or compatible event layer for live application updates. Do not treat it as the durable database.

### Event envelope

```json
{
  "id": "evt_example",
  "type": "message.created",
  "version": 1,
  "occurredAt": "2026-01-01T00:00:00.000Z",
  "payload": {}
}
```

Payload schemas must be validated. Keep event payloads minimal and never include secrets.

### Initial event types

- `message.created`
- `message.updated`
- `message.deleted`
- `dm.created`
- `presence.updated`
- `community.member_joined`
- `community.member_updated`
- `channel.updated`
- `notification.created`
- `meeting.updated`

### Event rules

- Authenticate WebSocket connections.
- Authorize each subscription to a community/channel/conversation.
- Never broadcast private channel or DM events globally.
- Clients must tolerate duplicate and out-of-order events.
- Include event IDs and stable entity IDs.
- Reconcile optimistic messages with server records.
- On reconnect, re-fetch authoritative state and missed history.
- Do not depend on an event being delivered exactly once.
- Initially, an in-process event dispatcher can be enough for a single API instance. Introduce Redis pub/sub or another broker when multiple instances need shared fanout.
- Persist durable data before publishing the corresponding event. For stronger delivery guarantees, consider an outbox pattern when operationally justified.

### Message send flow

1. User submits a message.
2. Client generates a request/idempotency ID and displays an optimistic pending message.
3. API authenticates user and authorizes channel access.
4. API validates body, rate limit, and idempotency key.
5. API writes message to PostgreSQL.
6. API publishes `message.created` to authorized subscribers.
7. Sender reconciles optimistic message with canonical server response.
8. On failure, mark the optimistic message failed and offer retry.
9. Retrying with the same idempotency key must not create a duplicate.

---

## 9. Voice, video, and screen sharing

### Media architecture

Use LiveKit as the initial SFU. Each participant publishes permitted tracks to the media server; the server forwards tracks to subscribed participants. This is more practical for group calls than a full peer-to-peer mesh.

### Join flow

1. User clicks Join.
2. Client requests a meeting token from PingRoom API.
3. API checks authentication, membership, ban/mute policy, room status, and capacity policy.
4. API creates a short-lived room-scoped token with least-privilege grants.
5. Client connects to the configured LiveKit endpoint.
6. Client requests camera/microphone permission after explicit user intent.
7. Client publishes tracks and subscribes to participant tracks.
8. UI renders real participant and track state.
9. Client leaves, disconnects, removes listeners, and releases media tracks.
10. Provider events/API state reconcile meeting lifecycle as needed.

### Meeting state machine

Represent connection state explicitly:

- `idle`
- `requesting-permissions`
- `connecting`
- `connected`
- `reconnecting`
- `permission-denied`
- `device-unavailable`
- `connection-failed`
- `leaving`
- `ended`

Legal transitions should be implemented in `packages/meeting-core` and tested. A late async connection result must not reconnect a room after the user has left.

### Call controls

- Toggle microphone.
- Toggle camera.
- Select microphone, camera, and output device where supported.
- Start/stop screen sharing.
- View participant list and speaking/connection status where available.
- Leave call.
- Host/moderator actions if supported by backend policy.
- Clear reconnecting and failed states.

Never show "muted" or "camera off" solely because a button was clicked; reflect the actual media track state. Always show a visible indicator when sharing a screen.

### Failure cases

Test:
- User denies camera/microphone permissions.
- No camera or microphone exists.
- Device is busy or removed during call.
- Network changes or temporarily disappears.
- Media server disconnects.
- Token expires.
- User is removed or banned while connected.
- User rapidly clicks join/leave.
- Screen sharing ends outside the app.
- Desktop app closes while tracks are active.
- API is reachable while media connectivity fails, and vice versa.

### TURN and production networking

Production media needs correct firewall, TLS, UDP/TCP, ICE, and TURN/relay configuration for restrictive networks. A successful local call does not prove production connectivity. Test on multiple networks and devices. Monitor packet loss, jitter, RTT, reconnects, media errors, and egress costs.

### Recording policy

Recording is out of MVP. If added later, require clear participant notice/consent, visible recording state, access control, encryption, retention/deletion rules, audit logs, and applicable legal review. Never silently record.

---

## 10. UI and interaction design

### Visual direction

PingRoom should feel familiar to users of community chat apps while having its own brand.

- Dark charcoal/slate surfaces.
- Restrained purple accent with semantic success/warning/error colors.
- Compact, legible typography.
- Rounded but not excessively bubbly surfaces.
- Strong hierarchy and consistent spacing.
- Clear active, hover, disabled, loading, and focus states.
- Avoid decorative gradients that reduce text contrast.
- Support a light theme later through tokens, not hard-coded component styles.

### Desktop layout

```text
┌──────────────┬───────────────────────┬──────────────────────────────────┐
│ Community    │ Channel / DM sidebar  │ Main content                     │
│ rail         │                       │                                  │
│              │ COMMUNITY NAME        │ # channel-name        Search     │
│ [icon]       │ TEXT CHANNELS         ├──────────────────────────────────┤
│ [icon]       │  # general             │ Message history                  │
│ [icon]       │  # projects            │                                  │
│ [icon]       │ VOICE CHANNELS        │                                  │
│ [icon]       │  🔊 Lounge             ├──────────────────────────────────┤
│              │                       │ Message composer                  │
├──────────────┴───────────────────────┴──────────────────────────────────┤
│ Current user · presence · microphone · headphones · settings             │
└──────────────────────────────────────────────────────────────────────────┘
```

Main regions:

1. **Community rail:** community icons, create/join action, home/DM entry.
2. **Navigation sidebar:** channel categories, channels, DMs, voice participants when joined.
3. **Main pane:** chat history, welcome/empty state, or active meeting.
4. **Optional right panel:** members, pinned details, or meeting participants.
5. **Current-user panel:** avatar, presence, microphone/headphone controls, settings.

### Core screens

- Authentication and onboarding.
- Home/direct messages.
- Community creation/join.
- Community/channel view.
- Direct conversation.
- Meeting pre-join screen with device checks.
- Active audio/video meeting.
- User settings: profile, appearance, audio/video, notifications, privacy.
- Community settings: roles, channels, invitations, moderation.
- Error, offline, reconnecting, empty, and loading states.

### Component inventory

Shared package `@pingroom/ui` should provide presentational components:

- `Button`, `IconButton`, `Tooltip`
- `Avatar`, `StatusIndicator`
- `TextInput`, `SearchInput`, `MessageComposer`
- `Dialog`, `Popover`, `DropdownMenu`
- `CommunityRailItem`, `ChannelRow`
- `MessageItem`, `MemberRow`
- `VideoTile`, `CallControl`, `ConnectionStatus`
- `EmptyState`, `LoadingState`, `ErrorState`
- `Toast`, `Skeleton`, `ConfirmDialog`

Keep data fetching and business logic out of presentational UI components. Use semantic HTML and accessible labels. Do not use emojis as a permanent replacement for a consistent icon system.

### Interaction requirements

- Channel switching preserves sensible scroll position and loads correct history.
- Enter sends a message; Shift+Enter inserts a newline, unless the user changes the setting.
- Optimistic messages have pending/sent/failed states.
- Long message history is paginated/virtualized.
- Confirm destructive actions.
- Every modal supports keyboard focus management and Escape behavior where appropriate.
- Keyboard shortcuts must be documented and avoid conflicting with text input.
- Show unread counts and mention indicators without overwhelming the user.
- Provide clear device permission prompts and meeting connection states.

### State management

Choose one state-management approach and use it consistently. Separate:
- Server state/cache (API entities, pagination, invalidation).
- Local UI state (open dialogs, selected panel).
- Realtime ephemeral state (presence, connection quality).
- Media SDK state (tracks/participants, normalized through adapter).
- Persistent user preferences.

Do not duplicate server data in multiple independent stores without a synchronization strategy. Avoid global rerenders for every incoming message or presence tick.

---

## 11. Electron desktop security and lifecycle

Electron security is mandatory, not optional polish.

- `contextIsolation: true`.
- `nodeIntegration: false` in renderer.
- Use a restrictive Content Security Policy.
- Expose only a narrow, typed preload API for required desktop features.
- Validate all IPC inputs in the main process.
- Never expose unrestricted `ipcRenderer`, filesystem, shell, or arbitrary Node access.
- Deny unexpected navigation and new-window requests.
- Open external links through a controlled allowlisted handler.
- Do not load untrusted remote content in a privileged renderer.
- Keep Electron and dependencies updated.
- Treat message bodies, filenames, URLs, and downloaded files as untrusted input.
- Ensure closing/leaving a meeting releases camera/microphone tracks and subscriptions.
- Test application shutdown during active calls.
- Store secrets in an appropriate OS credential facility if desktop persistence is required; never hard-code them.

The renderer should communicate with the backend using the API client and use browser-supported media APIs/LiveKit client SDK. Electron main process must not become a shortcut around backend authorization.

---

## 12. File attachments and object storage (after text MVP)

When attachments are introduced:

1. API authorizes upload intent.
2. Server issues a short-lived upload URL or controlled upload session.
3. Client uploads to private object storage.
4. Server validates metadata and records attachment ownership.
5. Download access is checked before issuing a short-lived URL.
6. Apply size/type limits, safe generated storage keys, and malware scanning where feasible.
7. Never trust file extension alone.
8. Do not render uploaded HTML/SVG as trusted app content.
9. Set retention and deletion policies.
10. Do not store large file bytes in PostgreSQL message records.

Link previews should be postponed or implemented in a hardened fetch service. Prevent SSRF by blocking private/link-local addresses, validating redirects, limiting response size/time, and avoiding arbitrary internal network access.

---

## 13. Notifications, unread state, and presence

### Presence

Presence is ephemeral and approximate, not a security boundary.

- Track active sessions/connections.
- Use heartbeats and TTLs to remove stale presence.
- A user can be connected on multiple devices.
- Derive online status from active connections, not a manually trusted client flag.
- Store last-seen data only if the product requires it.
- If running multiple API instances, use Redis or another shared mechanism for presence/fanout.

### Unread state

Store a per-user last-read marker or equivalent stable cursor for each channel/conversation. Do not calculate unread counts by loading every message on every app launch. Mention counts and notification behavior should be derived efficiently and tested against edits/deletions.

### Notifications

MVP may start with in-app unread indicators and desktop notifications. Ask permission before enabling OS notifications. Do not show private message content on lock screens without a clear user preference.

---

## 14. Observability and operations

### Logging

- Use structured logs with request/correlation IDs.
- Redact credentials, cookies, access tokens, media tokens, and sensitive message contents.
- Avoid logging full request bodies by default.
- Include module, operation, result, duration, and request ID.

### Health checks

- Liveness: process is alive.
- Readiness: required dependencies are available for serving traffic.
- Do not reveal internal hostnames, credentials, database URLs, or stack traces.

### Metrics to collect

- API request count, error rate, and latency.
- Database query latency and pool saturation.
- WebSocket connection count and reconnect rate.
- Message send failures and duplicate/idempotency outcomes.
- Media-token issuance errors.
- Call join success rate and connection duration.
- Media packet loss, jitter, RTT, reconnects where provider exposes them.
- Media egress and TURN usage/cost.
- Client crash and renderer error rates.

### Backups and recovery

- Configure automated PostgreSQL backups.
- Test restoring backups, not merely creating them.
- Document migration rollback/forward-fix strategy.
- Keep staging separate from production.
- Rotate secrets and document incident response.
- Define release rollback and compatibility behavior.

---

## 15. Testing strategy

### Unit tests

Use Vitest for:
- Permission helper logic.
- Zod validation schemas.
- Meeting state machine transitions.
- Event reconciliation and duplicate handling.
- Cursor encoding/decoding.
- Idempotency behavior.
- Message normalization and limits.
- Presence expiry logic.
- Unread/read-state calculations.

### API integration tests

Use a disposable test database:
- Authentication/session expiry.
- Community creation and membership.
- Channel privacy and role enforcement.
- Message create/edit/delete.
- Duplicate request idempotency.
- DM privacy boundaries.
- Invitation expiry, revocation, and use limits.
- Media-token authorization and grants.
- Rate limits and malformed input.
- Block/report/moderation behavior.

### UI tests

- Keyboard navigation and focus.
- Empty/loading/error states.
- Composer send/retry.
- Channel switching and message pagination.
- Modal confirmation.
- Permission-denied and no-device states.
- Responsive web layout and accessible names.

### End-to-end tests

1. Two users authenticate in separate sessions.
2. One creates a community and channel.
3. The other joins via invitation.
4. Both exchange persistent messages.
5. A non-member cannot read a private channel.
6. Users join and leave a media room.
7. Camera/microphone permission denial is handled.
8. Network loss and reconnect do not duplicate messages.
9. Logout invalidates the session.
10. A user cannot access another user's DM by changing an ID.

Use controlled test media devices for repeatable call tests. Separate deterministic UI tests from tests that require real media/network infrastructure.

### CI pipeline

1. Install using the committed lockfile.
2. Format/lint.
3. Type-check.
4. Unit tests.
5. Build affected packages/apps.
6. API integration tests with disposable dependencies.
7. Dependency/secret scanning.
8. Selected E2E tests.
9. Package release artifacts only in a trusted release workflow.

Never run tests against production user data or expose secrets in CI logs/artifacts.

---

## 16. Performance and scaling strategy

### Start simple

Initial deployment:
- One modular Fastify API.
- PostgreSQL with backups and connection pooling.
- One suitable LiveKit development/test deployment.
- No Redis until shared state or multi-instance fanout requires it.
- No custom message broker until the event workload justifies it.

### Client performance

- Cursor pagination for messages and members.
- Virtualize long message/member lists.
- Lazy-load infrequent settings/admin screens.
- Avoid unnecessary rerenders on presence/media events.
- Dispose listeners and media tracks.
- Keep shared packages tree-shakeable and platform-neutral.
- Measure startup time, memory, rendering responsiveness, and bundle size.

### Server performance

- Add indexes for observed query patterns.
- Inspect slow queries and connection pool saturation.
- Bound request bodies and page sizes.
- Rate-limit abuse-prone routes.
- Use idempotency for retry-prone writes.
- Add shared presence/event fanout when horizontal API scaling begins.
- Use object storage for uploads/recordings.
- Scale media infrastructure according to measured room sizes, bitrate, subscriptions, and egress.

Do not claim a participant capacity or uptime target until it has been tested under realistic workloads.

---

## 17. Environment configuration

Maintain `.env.example` with placeholder values only. Never commit actual `.env` files.

Expected configuration categories:
- `NODE_ENV`
- `PORT`
- `APP_ORIGIN` / allowed origins
- `DATABASE_URL`
- Authentication/session configuration
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- Logging level
- Optional Redis URL
- Optional object-storage endpoint/bucket/credentials

Validate environment variables at startup and fail with a clear message if required values are missing. Do not print secret values in validation errors. Desktop/web public configuration may contain public endpoints, but never server secrets.

---

## 18. Local development and commands

The intended developer workflow is:

```bash
corepack enable
pnpm install
pnpm dev
```

The actual scripts must be implemented before these commands are considered functional.

Target root commands:

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm format
pnpm format:check
```

Local infrastructure should be documented in Docker Compose. Seed only fake development data. Include clear instructions to start PostgreSQL and the selected media server, apply migrations, and create development accounts.

---

## 19. Implementation roadmap and exit criteria

Build vertical slices. Each phase must work end-to-end before the next begins.

### Phase 0 — Repository foundation

- [ ] Initialize pnpm workspace and Turborepo.
- [ ] Pin Node/pnpm/tool versions.
- [ ] Add strict TypeScript, ESLint, formatter, and shared scripts.
- [ ] Create desktop, web, and API shells.
- [ ] Create only the first necessary shared packages.
- [ ] Add environment validation and `.env.example`.
- [ ] Add CI for lint, typecheck, tests, and build.
- [ ] Implement base design tokens and app shell.

**Exit criteria:** clean install works; desktop/web/API run; lint, typecheck, tests, and build pass.

### Phase 1 — Identity and communities

- [ ] Choose and integrate authentication.
- [ ] Profile and settings basics.
- [ ] Create/list/switch communities.
- [ ] Membership and role checks.
- [ ] Create/list text and voice channels.
- [ ] Database migrations and seed data.

**Exit criteria:** two separate accounts can create/join a community and only see authorized channels.

### Phase 2 — Persistent text chat

- [ ] Load message history with cursor pagination.
- [ ] Send/edit/delete messages.
- [ ] Optimistic pending/sent/failed states.
- [ ] Idempotent retry.
- [ ] Realtime event delivery and reconciliation.
- [ ] Direct conversations and DMs.
- [ ] Basic block/report controls.
- [ ] Unread state.

**Exit criteria:** two clients exchange persisted messages; refresh/reconnect recovers history; retries do not duplicate messages; unauthorized users cannot read private data.

### Phase 3 — Voice/video

- [ ] Configure LiveKit development setup.
- [ ] Implement server-authorized room-token endpoint.
- [ ] Join/leave voice/video rooms.
- [ ] Camera/microphone toggles and permissions.
- [ ] Participant list/grid.
- [ ] Screen sharing.
- [ ] Connection state and reconnect handling.
- [ ] Release media resources on leave/close.
- [ ] Test on multiple devices/networks.

**Exit criteria:** multiple participants can hear/see each other in controlled testing; denial, disconnect, and retry states are understandable and tested.

### Phase 4 — Product completeness

- [ ] Invitations with expiry/revocation.
- [ ] Moderator actions and audit events.
- [ ] Message search and reactions.
- [ ] Notifications and mention/unread behavior.
- [ ] Meeting history.
- [ ] File attachments with safe storage.
- [ ] Keyboard shortcuts and accessibility review.
- [ ] Windows installer and release process.

### Phase 5 — Public beta readiness

- [ ] HTTPS/WSS and production media networking.
- [ ] Database backup and restore test.
- [ ] Structured logs, metrics, alerts, and crash reporting.
- [ ] API and media load tests.
- [ ] Security/dependency audit.
- [ ] Privacy policy, terms, retention and deletion policies.
- [ ] Abuse-report review and moderation process.
- [ ] Incident response and rollback procedure.
- [ ] Beta feedback loop.

---

## 20. Definition of done

A feature is not complete just because its screen exists.

A feature is done only when:

- The behavior works end-to-end.
- Input is validated on the server.
- Authorization is enforced and tested.
- Loading, empty, error, retry, and relevant offline states exist.
- Realtime behavior is reconciled with persisted state.
- Resource cleanup is implemented.
- Unit/integration/E2E tests cover important paths.
- Logs are useful but do not leak secrets or private content.
- Accessibility and keyboard behavior are considered.
- Documentation and environment examples are updated.
- The feature passes lint, typecheck, tests, and build.

---

## 21. Coding-agent instructions

When using this README with an AI coding agent, follow these rules:

1. Read this file before changing architecture.
2. Inspect the current repository before creating files; preserve working code and existing conventions where reasonable.
3. Implement one phase or small vertical slice at a time.
4. Do not generate every feature in one giant code dump.
5. Before coding a phase, list files to create/change and the acceptance criteria.
6. Implement real data flow; do not substitute mock data for a feature described as functional unless explicitly building a demo fixture.
7. Do not invent successful test results. Run commands and report the actual result.
8. Add migrations, validation, authorization, and tests with the feature, not as a distant cleanup task.
9. Keep package boundaries intact and avoid circular dependencies.
10. Never place secrets in client code, source control, logs, or generated documentation.
11. Use the official LiveKit SDK and docs; do not invent SDK method names.
12. Treat network data and user-generated content as untrusted.
13. Prefer a small tested implementation over a huge unverified implementation.
14. If a requirement is ambiguous, make the safest minimal decision and document it.
15. Update this README when the actual architecture changes.

### First task for the coding agent

Implement **Phase 0 only**. Inspect the repository, propose the exact files and scripts, then create the workspace and minimal desktop/web/API shells with strict TypeScript, linting, formatting, and CI. Do not implement fake calls or pretend chat is already functional. Finish by running the available checks and reporting exact results.

---

## 22. Official technical references

- Turborepo repository structure: https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository
- pnpm workspaces: https://pnpm.io/workspaces
- Electron security: https://www.electronjs.org/docs/latest/tutorial/security
- WebRTC overview: https://webrtc.org/
- LiveKit documentation: https://docs.livekit.io/
- LiveKit self-hosting: https://docs.livekit.io/transport/self-hosting/
- Fastify documentation: https://fastify.dev/docs/latest/
- Prisma documentation: https://www.prisma.io/docs
- PostgreSQL documentation: https://www.postgresql.org/docs/
- Zod documentation: https://zod.dev/
- Playwright documentation: https://playwright.dev/docs/intro

Always verify current official docs when implementing version-sensitive APIs.

---

## Final principle

**Build PingRoom as a real communication product, not a collection of disconnected screens.** Start with a clean monorepo, implement persistent chat end-to-end, then add reliable voice/video through a properly secured media integration. Keep the architecture understandable, test the failure paths, and expand only when the previous phase is stable.
