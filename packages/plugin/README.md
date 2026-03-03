# opencode-presence

Real-time presence sharing plugin for OpenCode. See which GitHub friends are online, what they're working on, and share your own status.

## Features

- **Real-time presence**: See when friends come online or go offline
- **Status sharing**: Share custom status messages with friends
- **Model tracking**: See what AI models friends are using
- **Token usage**: Track token consumption across sessions
- **Privacy controls**: Granular settings for what you share
- **Toast notifications**: Get notified when friends come online

## Prerequisites

- OpenCode CLI installed
- GitHub CLI (`gh`) authenticated with `gh auth login`
- Access to a presence server (default: `ws://localhost:8787/ws`)

## Installation

```bash
npm install opencode-presence
```

Add to your OpenCode config:

```json
{
  "plugins": ["opencode-presence"]
}
```

## Configuration

The plugin creates a config file at `~/.config/opencode/presence.json`:

```json
{
  "serverUrl": "ws://localhost:8787/ws",
  "enabled": true,
  "privacy": {
    "shareStatus": true,
    "shareModel": true,
    "shareTokens": true,
    "shareProjectName": false
  }
}
```

Override the server URL with the `OPENCODE_PRESENCE_URL` environment variable.

## Commands

### `/friends`

Show all online friends with their status, model, and token usage.

```
/friends
```

### `/status <message>`

Set your presence status message.

```
/status Working on the new feature
```

### `/friend <username>`

View detailed information about a specific friend.

```
/friend alice
```

### `/presence-settings`

View and update your privacy settings.

```
/presence-settings
```

## Custom Tools

The plugin registers four custom tools that can be used in prompts:

- `friends_online` - Get list of online friends (with optional filter)
- `set_status` - Update your status message
- `friend_detail` - Get detailed info about a specific friend
- `update_presence_settings` - Update privacy settings

## Privacy

You control what information is shared with friends:

- **Share Status**: Your custom status message
- **Share Model**: Current AI model and provider
- **Share Tokens**: Token usage statistics
- **Share Project**: Current project name

By default, project names are not shared. All other fields are shared by default.

## How It Works

1. Plugin connects to presence server using your GitHub token
2. Server fetches your GitHub followers/following to build friend list
3. Presence updates are broadcast only to mutual friends
4. All data is in-memory (no persistence)
5. Heartbeat every 30 seconds keeps connection alive
6. Auto-reconnect with exponential backoff on disconnect

## Development

Build the plugin:

```bash
bun run build
```

Watch mode:

```bash
bun run dev
```

## License

MIT
