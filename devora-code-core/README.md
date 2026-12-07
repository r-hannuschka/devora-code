# Devora Code

Seamless time tracking and issue management directly inside VS Code.

## Getting Started

Set your project name in VS Code settings (`.vscode/settings.json` or a `.code-workspace` file):

```jsonc
{
  "devora-code.projectName": "My Project"
}
```

That's the only required setting. Once set, all Devora Code commands become available in the command palette.

---

## Settings

All settings are **resource-scoped** (per-workspace) and go into `.vscode/settings.json` or a `.code-workspace` file. They are provided by three extensions:

- **Core** — time tracking (always needed)
- **GitHub Issues** — GitHub repository integration
- **Jira API** — Atlassian Jira integration

Choose **one** issue provider and wire it through the core `services` setting:

```json
{
  "devora-code.projectName": "My Project",
  "devora-code.services": {
    "issues": "trueffelmafia.devora-code-github"
  }
}
```

---

## Core — time tracking

The core extension handles time sheets, backups, and project switching.

### Quick start

```jsonc
{
  "devora-code.projectName": "My Project"
}
```

### Full reference

```jsonc
{
  "devora-code.projectName": "My Project",
  "devora-code.timesheetStorageDir": "./.devora-code/timesheets",
  "devora-code.backupStorageDir": "./.devora-code/backup",
  "devora-code.linkedProjects": ["Alpha", "Beta"],

  "devora-code.services": {
    "issues": "trueffelmafia.devora-code-github"
  }
}
```

| Setting | Type | Default | Description |
|---|---|---|---|
| `devora-code.projectName` | `string` | `""` | **Required.** Name of the current project. Commands remain hidden without it. |
| `devora-code.timesheetStorageDir` | `string` | `"./.devora-code/timesheets"` | Directory where `.devora-timesheet` files are stored. |
| `devora-code.backupStorageDir` | `string` | `"./.devora-code/backup"` | Directory where automatic timesheet backups are saved. |
| `devora-code.linkedProjects` | `string[]` | `[]` | Additional project names in the timesheet view switcher for quick cross-project switching. |
| `devora-code.services` | `object` | `{}` | Maps core capabilities to satellite extensions. One per capability to avoid conflicts. |

#### `devora-code.services` — available keys

| Key | Description | Example |
|---|---|---|
| `issues` | The satellite extension that loads tasks and issues | `"trueffelmafia.devora-code-github"` |

---

## GitHub Issues — integration

Connects to a GitHub repository to sync issues as tasks in your timesheet.

### Quick start

```jsonc
{
  "devora-code.github.owner": "r-hannuschka",
  "devora-code.github.repo": "devora-code",
  "devora-code.github.accessToken": "ghp_..."
}
```

### Full reference

```jsonc
{
  "devora-code.github.owner": "r-hannuschka",
  "devora-code.github.repo": "devora-code",
  "devora-code.github.accessToken": "ghp_xxxxxxxxxxxx",
  "devora-code.github.baseUrl": "https://api.github.com",

  "devora-code.github.issueTypeMap": {
    "feature": "FEATURE",
    "bug": "BUG"
  },
  "devora-code.github.statusMap": {
    "in progress": "IN_PROGRESS",
    "test": "TEST"
  }
}
```

| Setting | Type | Default | Description |
|---|---|---|---|
| `devora-code.github.owner` | `string` | `""` | GitHub organization or username. |
| `devora-code.github.repo` | `string` | `""` | Repository name. |
| `devora-code.github.accessToken` | `string` | `""` | GitHub Personal Access Token (with `repo` scope). |
| `devora-code.github.baseUrl` | `string` | `""` | GitHub Enterprise API base URL — leave empty for github.com. |
| `devora-code.github.issueTypeMap` | `object` | `{}` | GitHub labels mapped to internal issue types (`"BUG"`, `"FEATURE"`). |
| `devora-code.github.statusMap` | `object` | `{}` | GitHub labels mapped to internal statuses (`"TO_DO"`, `"IN_PROGRESS"`, `"TEST"`, `"DONE"`). |

#### Example — type & status mapping

Label `feature` → FEATURE, `bug` → BUG, label `In Progress` → IN_PROGRESS, `ready-for-testing` → TEST, `done` → DONE:

```jsonc
{
  "devora-code.github.issueTypeMap": {
    "feature": "FEATURE",
    "bug": "BUG"
  },
  "devora-code.github.statusMap": {
    "In Progress": "IN_PROGRESS",
    "ready-for-testing": "TEST",
    "done": "DONE"
  }
}
```

---

## Jira API — integration

Connects to an Atlassian Jira instance to sync issues as tasks in your timesheet.

### Quick start

```jsonc
{
  "devora-code.jira.apiUrl": "https://my-company.atlassian.net/rest/api/3",
  "devora-code.jira.userName": "user@example.com",
  "devora-code.jira.apiToken": "JIRA_API_TOKEN",
  "devora-code.jira.projectKey": "PROJ"
}
```

### Full reference

```jsonc
{
  "devora-code.jira.apiUrl": "https://my-company.atlassian.net/rest/api/3",
  "devora-code.jira.userName": "user@example.com",
  "devora-code.jira.apiToken": "JIRA_API_TOKEN",
  "devora-code.jira.projectKey": "PROJ",

  "devora-code.jira.issueTypeMapping": {
    "Bug": "BUG",
    "Story": "FEATURE"
  },
  "devora-code.jira.statusMapping": {
    "To Do": "TO_DO",
    "In Progress": "IN_PROGRESS",
    "Testing": "TEST",
    "Done": "DONE"
  }
}
```

| Setting | Type | Default | Description |
|---|---|---|---|
| `devora-code.jira.apiUrl` | `string` | `""` | Jira REST API URL (e.g. `https://company.atlassian.net/rest/api/3`). |
| `devora-code.jira.userName` | `string` | `""` | Jira user email or username. |
| `devora-code.jira.apiToken` | `string` | `""` | Jira API token (generate at atlassian.com/account/security/api-tokens). |
| `devora-code.jira.projectKey` | `string` | `""` | Jira project key (e.g. `PROJ`, `DEV`). |
| `devora-code.jira.issueTypeMapping` | `object` | `{}` | Jira issue type names mapped to internal types (`"BUG"`, `"FEATURE"`). |
| `devora-code.jira.statusMapping` | `object` | `{}` | Jira status names mapped to internal statuses (`"TO_DO"`, `"IN_PROGRESS"`, `"TEST"`, `"DONE"`). |

---

## Commands

All commands appear under the **Devora Code** category in the command palette (when `projectName` is set).

| Command | Description |
|---|---|
| **Open Devora Code Dashboard** | Opens the webview dashboard |
| **Timesheet mit DevoraCode Synchronisieren** | Syncs the currently opened timesheet (also available as an editor title bar button) |
| **Create backup for all timesheets** | Creates a `.zip` backup of all timesheet files |
| **Restore backup from file** | Restores timesheets from a previously created backup |
| **Closes open timers and sanitizes timesheets** | Stops all running timers and cleans up timesheet data |
| **Projekt-Registry aktualisieren** | Refreshes the project registry (e.g. after `linkedProjects` changes) |

---

## File Association

`.devora-timesheet` files are treated as JSON with a "Devora Timesheet" language tag for syntax highlighting.
