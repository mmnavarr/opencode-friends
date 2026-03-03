# Task 18: Plugin First-Run Experience - Implementation Summary

## Overview
Successfully implemented first-run detection and setup guidance for the OpenCode Presence plugin. The system checks prerequisites (gh CLI, authentication, server URL) and provides non-blocking setup guidance via toast notifications.

## Files Created

### 1. `packages/plugin/src/setup.ts` (118 lines)
Core setup module with prerequisite checking and config creation.

**Exports**:
- `checkPrerequisites(): SetupCheckResult` - Run all prerequisite checks
- `createDefaultConfig(): void` - Create default config on first run
- `SetupCheckResult` interface - Type for check results

**Functions**:
- `checkGhCliInstalled()` - Check if gh CLI is installed via `which gh`
- `checkGhAuthenticated()` - Check if gh is authenticated via `getGhToken()`
- `checkPresenceServerUrl()` - Check if OPENCODE_PRESENCE_URL env var is set

## Files Updated

### 1. `packages/plugin/src/index.ts`
- Added import: `import { checkPrerequisites, createDefaultConfig } from "./setup.js"`
- Integrated setup check in plugin initialization (lines 43-63)
- Added exports for setup functions (lines 521-523)

**Integration Pattern**:
```typescript
(async () => {
  try {
    createDefaultConfig();
    const setupCheck = checkPrerequisites();
    if (!setupCheck.ready && toastManager) {
      for (const issue of setupCheck.issues) {
        toastManager.showSetupGuidance(issue);
      }
    }
  } catch (error) {
    console.error(`[PresencePlugin] Setup check error: ${error.message}`);
  }
})();
```

### 2. `packages/plugin/src/toasts.ts`
- Added `showSetupGuidance(issue: string): void` method (lines 134-146)
- Shows warning toast with 8-second duration
- Specific issue message with guidance

**Toast Format**:
```
⚠️ Setup: [specific issue message]
```

## Functionality

### checkPrerequisites()
Returns `{ ready: boolean; issues: string[] }`

**Checks**:
1. **gh CLI installed**: `which gh` command
   - Issue: "GitHub CLI (gh) is not installed. Install from https://cli.github.com"

2. **gh authenticated**: `getGhToken()` returns token
   - Issue: "GitHub CLI is not authenticated. Run 'gh auth login' to authenticate"

3. **Server URL configured**: `OPENCODE_PRESENCE_URL` env var set
   - Issue: "Presence server URL not configured. Set OPENCODE_PRESENCE_URL environment variable"

### createDefaultConfig()
Creates `~/.config/opencode/presence.json` if missing.

**Default Config**:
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

**Features**:
- Uses `OPENCODE_PRESENCE_URL` env var if set
- Creates directory recursively
- Graceful error handling (logs but doesn't crash)

### First-Run Integration
- Runs asynchronously (non-blocking)
- Creates default config on first run
- Shows setup guidance via toasts for each issue
- Plugin continues working even if setup fails

## Type Safety

### SetupCheckResult Interface
```typescript
export interface SetupCheckResult {
  ready: boolean;
  issues: string[];
}
```

### Exports
- `checkPrerequisites()` - Function
- `createDefaultConfig()` - Function
- `SetupCheckResult` - Type

## Build Verification

✅ All packages compile successfully
✅ No TypeScript errors or warnings
✅ setup.d.ts generated correctly (451 bytes)
✅ setup.js generated correctly (2.7 KB)
✅ index.d.ts exports setup functions
✅ toasts.d.ts includes showSetupGuidance method

## Test Scenarios

### Scenario 1: All Prerequisites Met
- gh CLI installed ✓
- gh authenticated ✓
- OPENCODE_PRESENCE_URL set ✓
- **Result**: No toasts shown, plugin initializes normally

### Scenario 2: Missing gh CLI
- gh CLI not installed
- **Result**: Toast shows "GitHub CLI (gh) is not installed. Install from https://cli.github.com"

### Scenario 3: gh Not Authenticated
- gh CLI installed but not authenticated
- **Result**: Toast shows "GitHub CLI is not authenticated. Run 'gh auth login' to authenticate"

### Scenario 4: Missing Server URL
- gh CLI installed and authenticated
- OPENCODE_PRESENCE_URL not set
- **Result**: Toast shows "Presence server URL not configured. Set OPENCODE_PRESENCE_URL environment variable"

### Scenario 5: First Run Config Creation
- No ~/.config/opencode/presence.json exists
- **Result**: Default config created with sensible defaults

## Key Design Decisions

1. **Non-blocking Setup**
   - Setup check runs asynchronously in background
   - Plugin initializes immediately
   - Setup guidance shown as toasts
   - No blocking on missing prerequisites

2. **Specific Error Messages**
   - Each issue has clear, actionable guidance
   - gh CLI installation link provided
   - gh auth login command suggested
   - Environment variable name specified

3. **Default Config Creation**
   - Automatic on first run
   - No manual setup required
   - Uses environment variable if available
   - Graceful error handling

4. **Toast Warnings**
   - Setup guidance shown via warning toasts
   - 8-second duration (longer than normal 5s)
   - Warning variant for visibility
   - Non-intrusive but noticeable

5. **Graceful Degradation**
   - Plugin works even if setup fails
   - Errors logged but don't crash
   - Toast failures don't block plugin

## Integration Points

### setup.ts
- Exports `checkPrerequisites()` and `createDefaultConfig()`
- Uses `getGhToken()` from shared package
- Uses Node.js built-ins: `execSync`, `readFileSync`, `homedir`, `join`

### index.ts
- Imports setup functions
- Runs setup check asynchronously
- Shows toasts for issues
- Exports setup functions for testing

### toasts.ts
- `showSetupGuidance()` method
- Warning toast variant
- Longer duration for setup messages

## Files Generated

- `packages/plugin/dist/setup.d.ts` - Type definitions
- `packages/plugin/dist/setup.js` - Compiled JavaScript
- Updated `packages/plugin/dist/index.d.ts` - Exports setup functions
- Updated `packages/plugin/dist/index.js` - Setup integration
- Updated `packages/plugin/dist/toasts.d.ts` - showSetupGuidance method
- Updated `packages/plugin/dist/toasts.js` - showSetupGuidance implementation

## Verification Evidence

✅ Evidence saved to: `.sisyphus/evidence/task-18-verification.txt`
✅ Learnings appended to: `.sisyphus/notepads/opencode-social-presence/learnings.md`

## Next Steps

- Task 19: Server-side setup validation
- Task 20: Setup wizard UI
- Task 21: Configuration management UI
