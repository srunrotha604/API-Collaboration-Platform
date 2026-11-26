# APIHub

A real-time API collaboration platform for development teams — build, test, and share API collections together.

## Stack

| Layer | Technology |
|---|---|
| Web | Next.js 15 + TypeScript + Tailwind CSS |
| Desktop | Tauri 2 + React *(Phase 8)* |
| Backend | ASP.NET Core .NET 10 |
| Real-time | SignalR |
| Database | MySQL 8.4 |
| Cache / Presence | Redis 7 |
| ORM | EF Core 9 + Pomelo |
| Auth | ASP.NET Core Identity + JWT |
| Deployment | Docker |

## Project structure

```
├── apps/
│   ├── web/                  # Next.js application
│   │   └── src/
│   │       ├── app/          # Next.js App Router pages
│   │       ├── components/   # Shared UI components
│   │       ├── features/
│   │       │   ├── workspace/
│   │       │   ├── collections/
│   │       │   ├── requests/
│   │       │   └── environments/
│   │       ├── hooks/        # Shared React hooks
│   │       ├── lib/          # API client, utilities
│   │       ├── styles/       # Global styles
│   │       └── types/        # Shared TypeScript types
│   └── desktop/              # Tauri desktop app (Phase 8)
│
├── backend/
│   └── src/
│       └── ApiHub.Api/       # ASP.NET Core Web API
│
├── infrastructure/
│   ├── docker/
│   └── mysql/
│
├── docs/
│   └── architecture/
│
├── docker-compose.yml
└── README.md
```

## Getting started

### Prerequisites

| Tool | Version |
|---|---|
| .NET SDK | 10.x |
| Node.js | 22+ |
| Docker | Latest |

### Run infrastructure

```bash
docker compose up -d mysql redis
```

### Run the backend

```bash
cd backend/src/ApiHub.Api
dotnet run
# → http://localhost:5000
```

### Run the web app

```bash
cd apps/web
npm install
npm run dev
# → http://localhost:3000
```

## Architecture

```
Next.js / Tauri
      │
      ├── REST API  (CRUD, auth, permissions)
      └── SignalR   (live edits, presence, events)
              │
        ASP.NET Core
              │
       ┌──────┴──────┐
     MySQL          Redis
  (persistent)   (presence, cache)
```

## Development roadmap

| Phase | Focus |
|---|---|
| 1 | Foundation — solution structure, Docker, scaffold ✅ |
| 2 | Authentication — register, login, JWT, refresh tokens |
| 3 | Workspaces — teams, invites, roles |
| 4 | Collections — folders, requests, persistence |
| 5 | Request Engine — HTTP builder, headers, body, auth |
| 6 | Real-time — SignalR sync, presence, concurrent editing |
| 7 | Environments — dev/staging/prod variables, secrets |
| 8 | Desktop — Tauri packaging and distribution |
