# opencode-friends

Real-time presence sharing for OpenCode users. See which GitHub friends are online, what they're working on, and share your own status.

## Overview

This monorepo contains three packages:

- **plugin** - OpenCode plugin for presence tracking
- **server** - WebSocket server for real-time presence sync
- **shared** - Shared types and utilities

## Quick Start

### 1. Install Dependencies

```bash
bun install
```

### 2. Build All Packages

```bash
bun run build
```

### 3. Start the Server

```bash
cd packages/server
bun run start
```

The server listens on `ws://localhost:8787/ws` by default.

### 4. Install the Plugin

Add to your OpenCode config:

```json
{
  "plugins": ["./packages/plugin"]
}
```

Or publish to npm and install:

```bash
npm install opencode-presence
```

### 5. Authenticate with GitHub

```bash
gh auth login
```

The plugin reads your GitHub token from `~/.config/gh/hosts.yml`.

## Features

- Real-time presence updates for GitHub friends
- Custom status messages
- Model and token usage tracking
- Privacy controls for data sharing
- Toast notifications for friend status changes
- Friend-filtered broadcasts (only mutual friends see your presence)

## Commands

- `/friends` - Show online friends
- `/status <message>` - Set your status
- `/friend <username>` - View friend details
- `/presence-settings` - Configure privacy

## Development

### Build All Packages

```bash
bun run build
```

### Watch Mode

```bash
bun run dev
```

### Run Server in Dev Mode

```bash
cd packages/server
bun run dev
```

### Project Structure

```
opencode-friends/
├── packages/
│   ├── plugin/          # OpenCode plugin
│   │   ├── src/
│   │   │   ├── index.ts       # Plugin entry point
│   │   │   ├── config.ts      # Config management
│   │   │   ├── ws-client.ts   # WebSocket client
│   │   │   ├── collector.ts   # Usage tracking
│   │   │   ├── privacy.ts     # Privacy manager
│   │   │   └── toasts.ts      # Toast notifications
│   │   └── package.json
│   ├── server/          # Presence server
│   │   ├── src/
│   │   │   ├── index.ts       # Server entry point
│   │   │   ├── ws.ts          # WebSocket handlers
│   │   │   ├── presence.ts    # Presence manager
│   │   │   └── friends.ts     # Friend graph cache
│   │   └── package.json
│   └── shared/          # Shared types
│       ├── src/
│       │   ├── types.ts       # Wire protocol types
│       │   ├── github.ts      # GitHub token reader
│       │   └── github-api.ts  # GitHub API client
│       └── package.json
├── .opencode/
│   └── commands/        # Command templates
│       ├── friends.md
│       ├── status.md
│       ├── friend.md
│       └── presence-settings.md
├── package.json         # Root workspace config
└── tsconfig.json        # Root TypeScript config
```

## Deployment

The server can be deployed to Fly.io:

```bash
cd packages/server
fly deploy
```

Update the plugin config to point to your deployed server:

```json
{
  "serverUrl": "wss://your-app.fly.dev/ws"
}
```

## Privacy

All presence data is in-memory and ephemeral. No data is persisted to disk. You control what information is shared through privacy settings.

## License

MIT
