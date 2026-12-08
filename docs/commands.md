# Command-Flow

Die Command-Architektur verbindet Webview, Core und Satelliten über ein einheitliches, typisiertes Pattern — **ohne Registry-Boilerplate, ohne Hard-Coding**.

---

## Übersicht

```mermaid
graph LR
  Wv[Webview<br/>Angular] -->|postMessage| Core[devora-code-core<br/>CommandRouter]
  Core -->|Core-Command| Ctrl[CommandController]
  Core -->|Satellite-Command| Sat[Satellite-Extension]
  Ctrl --> Handler[Handler-Klasse<br/>@RegisterCommand]
  Sat --> Ctrl
  Handler --> Service[Domain-Service]
  Service --> Handler
```

| Schicht | Package / Ort | Verantwortung |
|---------|---------------|---------------|
| **Typen** | `@devora-code/api/<module>` | DTOs, Command-Types (`Command<"…">`) |
| **Core-Router** | `devora-code-core` | Unterscheidet Core vs. Satellite |
| **Core-Handler** | `devora-code-core/src/domain/<mod>/commands/` | `@RegisterCommand` → Handler |
| **SDK** | `@devora-code/sdk/command` | CommandController, Registry, Decorator, Factory |
| **Satelliten** | Satellite-Extensions | `ISatelliteController` + eigene Handler |

---

## Die drei Dateien pro Command

Ein Command braucht exakt drei Dateien — eine in jedem Bereich:

### 1. API Typ — `@devora-code/api/<module>/types/`

Die Daten, die fließen. Nur Interfaces, keine Logik.

```
devora-code-api/src/<module>/types/<name>.ts
```

**Beispiel — `project-entry.ts`:**
```typescript
/** Ein registriertes Projekt mit seinen Storage-Pfaden */
export interface ProjectEntry {
  uri: string;
  projectName: string;
  timesheetStorageDir: string;
  backupStorageDir: string;
}
```

### 2. API Command-Type — `@devora-code/api/<module>/commands/`

Die Typ-Definition des Commands — was ist der Type-String, hat es Payload?

```
devora-code-api/src/<module>/commands/<action>.command.ts
```

**Ohne Payload (lesen/abfragen):**
```typescript
import type { Command } from "../../core";

/** Alle registrierten Projekte abfragen – kein Payload */
export type ListProjectsCommand = Command<"project:list">;
```

**Mit Payload:**
```typescript
import type { Command } from "../../core";

/** Payload: Issue-Key des Tickets */
export interface StartSessionPayload {
  issueKey: string;
}

export type StartSessionCommand = Command<"session:start", StartSessionPayload>;
```

### 3. Core Command-Handler — `devora-code-core/src/domain/<module>/commands/`

Die Implementierung — verbindet den Command mit einem Service.

```
devora-code-core/src/domain/<module>/commands/<action>.command.ts
```

```typescript
import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import type { ProjectEntry } from "@devora-code/api/project";
import { container } from "tsyringe";
import { ProjectsService } from "../services/projects.service";

@RegisterCommand("project:list")
export class ListProjectsHandler implements CommandHandler<ProjectEntry[]> {
  async execute(): Promise<ProjectEntry[]> {
    const service = container.resolve(ProjectsService);
    return service.getRegisteredProjects();
  }
}
```

---

## Command-Typ: `Command<TType, TPayload>`

Das Basis-Interface kommt aus `@devora-code/api/core/command`.

```typescript
interface CommandBase<TType extends string> {
  id: string;
  readonly type: TType;
}

// Generisch: wenn TPayload unknown → payload optional, sonst required
export type Command<
  TType extends string = string,
  TPayload = unknown,
> = unknown extends TPayload
  ? CommandBase<TType> & { readonly payload?: TPayload }
  : CommandBase<TType> & { readonly payload: TPayload };
```

**Praktisches Beispiel:**
```typescript
type EmptyCommand = Command<"foo:bar">;
// → { id: string; type: "foo:bar"; payload?: undefined }

type WithPayload = Command<"foo:bar", { key: string }>;
// → { id: string; type: "foo:bar"; payload: { key: string } }
```

---

## Command-Naming

Regel: **`service:action`** — genau ein Doppelpunkt.

| Aktionstyp | Pattern | Beispiel |
|------------|---------|----------|
| Lesen | `list`, `get-detail`, `get-active` | `project:list`, `session:get-active` |
| Schreiben | `create`, `update`, `delete` | `project:create` |
| Aktion | `start`, `stop`, `pause`, `resume`, `reset` | `session:start`, `session:pause` |

---

## Namenskonventionen

| Element | Pattern | Beispiel |
|---------|---------|----------|
| **Typ-Interface** | `<Noun>` oder `<Noun>Entry` | `ProjectEntry`, `TimeEntry` |
| **Command-Type** | `<Action>Command` | `ListProjectsCommand`, `StartSessionCommand` |
| **Payload** | `<Action>Payload` | `StartSessionPayload` |
| **Response-Typ** | Gleich wie ReturnType | `ProjectEntry[]` oder `ListProjectsResponse` |
| **Handler-Klasse** | `<Verb><Noun>Handler` | `ListProjectsHandler` |
| **Decorator** | `@RegisterCommand("…")` | `@RegisterCommand("project:list")` |
| **Service** | `<Domain>Service` | `ProjectsService` |
| **Service-Method** | `<verb><noun>()` | `getRegisteredProjects()` |

---

## Der vollständige Ablauf

```mermaid
sequenceDiagram
    participant W as Webview/External
    participant R as CommandRouter
    participant C as CommandController
    participant Reg as CommandRegistry
    participant H as Handler.execute()
    participant S as Domain-Service

    W->>R: command.execute(cmd)
    R->>R: hasCommandHandler(type)?

    alt Core-Command (true)
        R->>C: controller.exec(cmd)
        C->>C: Dedup check (SHA256 type+payload)
        C->>Reg: get(type)
        Reg-->>C: Handler-Konstruktor
        C->>H: new Handler(cmd).execute()
        H->>S: container.resolve().method()
        S-->>H: result
        H-->>C: response
        C-->>R: CommandResponse | CommandErrorResponse
    else Satellite (false)
        R->>R: extractServiceKey(type)
        R->>Sat: extension.activate()
        Sat->>C: commandController.exec(cmd)
        C->>Reg: get(type)
        Reg-->>C: Handler-Konstruktor
        C->>H: new Handler(cmd).execute()
        H-->>C: response
        C-->>Sat: response
        Sat-->>R: response
    end

    R-->>W: response
```

### Details

1. **Command erstellen** — manuell `{ id: uuid, type, payload? }` oder `createCommand(type, payload?)`
2. **Router prüft** — `hasCommandHandler(type)` → lokal oder Satellite?
3. **Deduplication** — gleicher type + SHA256(payload) = dasselbe Promise (nur ein Handler-Aufruf)
4. **Handler instanziieren** — `new Handler(cmd).execute()`
5. **Service aufrufen** — über `container.resolve()` (tsyringe DI)
6. **Response zurück** — `CommandResponse` (code 0) oder `CommandErrorResponse` (code 500/404)

---

## Response-Formate

### Success

```typescript
interface CommandResponse {
  id: string;    // original command.id
  code: 0;
  data?: any;
}
```

### Error

```typescript
interface CommandErrorResponse {
  id: string;
  code: number;
  error: Error;
}
```

### Error-Codes

| Code | Bedeutung | Herkunft |
|------|-----------|----------|
| `0` | Success | Handler hat returniert |
| `404` | Unknown Command | Kein Handler gefunden, kein Satellite |
| `500` | Generic Error / Timeout | Handler hat Error geworfen oder 30s Timeout |

### Helper

```typescript
function isErrorResponse(response): response is CommandErrorResponse
```

---

## @RegisterCommand Decorator

Der Decorator registriert den Handler automatisch im `CommandRegistry` — **beim Import der Datei**.

```typescript
export function RegisterCommand(domain: string) {
  return function (ctor: CommandHandlerConstructor<any>) {
    const registry = container.resolve(CommandRegistry);
    registry.register(domain, ctor);
  };
}
```

**Das bedeutet:**
- Kein manueller `registry.register()` nötig
- Die Datei **muss** beim Extension-Start importiert werden (in `main.ts` oder Barrel-Export)
- Der Decorator feuert zur **Load-Zeit**, nicht zur Laufzeit

### Import sicherstellen

In `devora-code-core/src/main.ts` — Handler muss importiert sein:

```typescript
// Option A: Type-Import (ausreicht, Decorator feuert trotzdem)
import type { ListProjectsCommand } from "@devora-code/api/project";

// Option B: Direkter Import
import "./domain/project-registry/commands/list.command";
```

---

## Deduplication

Gleicher Command-Typ + gleicher Payload → nur ein Handler-Aufruf:

```typescript
const cmd1 = createCommand("project:list");
const cmd2 = createCommand("project:list");

const p1 = commandController.exec(cmd1);
const p2 = commandController.exec(cmd2);

// Gleicher type + SHA256(payload) → selbes Promise
// p1 === p2 (referenziell)
// Jede Response hat trotzdem ihre eigene response.id
```

Timeout: **30 Sekunden** → danach `CommandErrorResponse` mit code 500.

---

## CommandController API

```typescript
@singleton()
class CommandController {
  /** Handler für einen Command-Typ registrieren (intern) */
  registerHandler(type: string, ctor: CommandHandlerConstructor): void

  /** Prüfen, ob ein Handler registriert ist */
  hasCommandHandler(type: string): boolean

  /** Command ausführen – mit Dedup + Timeout */
  exec<TCommand extends Command>(command: TCommand): Promise<CommandResponse | CommandErrorResponse>
}
```

---

## CommandFactory

```typescript
function createCommand<TCommand>(type: string, payload?: any): CommandInstance<TCommand>
```

```typescript
const cmd = createCommand("project:list");
// → { id: "uuid", type: "project:list", payload: undefined }

const cmd2 = createCommand("session:start", { issueKey: "KVQAIP-1" });
// → { id: "uuid", type: "session:start", payload: { issueKey: "KVQAIP-1" } }
```

---

## Satelliten

Satelliten sind separate VSCode-Extensions, die Commands für einen Service-Key verarbeiten.

### ISatelliteController

```typescript
interface ISatelliteController {
  readonly id: string;
  readonly commands: readonly string[];
  handleHostCommand(command: Command): Promise<CommandResponse | CommandErrorResponse>;
}
```

### Handler im Satelliten

```typescript
// src/commands/list.command.ts
import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import type { IssueList } from "@devora-code/api";
import { container } from "tsyringe";
import { FileRepository } from "../repository/file.repository";

@RegisterCommand("issues:list")
export class ListIssuesHandler implements CommandHandler<IssueList> {
  async execute(): Promise<IssueList> {
    const repo = container.resolve(FileRepository);
    return await repo.getIssues();
  }
}
```

### Satellite Controller

```typescript
import { CommandController } from "@devora-code/sdk";
import type { ISatelliteController } from "@devora-code/sdk";

@injectable()
export class FileSatellite implements ISatelliteController {
  private readonly commandController = container.resolve(CommandController);

  public readonly id = "file";
  public readonly commands = ["issues:list"] as const;

  handleHostCommand(command: Command) {
    return this.commandController.exec(command);
  }
}
```

Siehe [Tutorial: Satellite-Extension](./devora-code-satellites/tutorial.md) für den vollständigen Aufbau.

---

## Routing-Logik (CommandRouter)

Der `CommandRouter` in `devora-code-core` ist der zentrale Dispatch-Punkt:

```
Command eingehen
  │
  ▼
┌─ hasCommandHandler(type)? ──────────────────────┐
│  Ja: CommandController.exec()                   │
│  Nein: extractServiceKey(type) → Satellite      │
└─────────────────────────────────────────────────┘
```

```typescript
async execute(command: Command): Promise<CommandResponse | CommandErrorResponse> {
  // 1. Core-Handler?
  if (this.commandController.hasCommandHandler(command.type)) {
    return await this.commandController.exec(command);
  }

  // 2. Satellite-Command?
  return await this.executeSatelliteCommand(command);
}
```

### Service-Key Extraction

Aus dem Command-Type wird der Service-Key extrahiert:

```
"jira:fetch-issues" → "jira"
"session:start"     → "session"
"project:list"      → ??? (kein bekannter Service → 404)
```

Der Service-Key muss in `DEVORA_CODE_SERVICES` stehen. Sonst: `CommandErrorResponse` mit code 404.

---

## Package-Struktur: @devora-code/api

```
devora-code-api/src/
├── core/                 ← Command, CommandResponse, CommandErrorResponse
├── issue/                ← Issue-Typen
├── logger/               ← Logger-Typen
├── project/              ← Project-Typen
│   ├── types/project-entry.ts
│   └── commands/list.command.ts
├── session/              ← Session-Typen
│   ├── types/active-session.ts
│   └── commands/*.command.ts
└── timesheet/            ← Timesheet-Typen
    ├── types/
    └── commands/
```

### package.json exports

```json
{
  "exports": {
    "./core": { "types": "./dist/core/index.d.ts", "default": "./dist/core/index.ts" },
    "./project": { "types": "./dist/project/index.d.ts", "default": "./dist/project/index.ts" },
    "./session": { "types": "./dist/session/index.d.ts", "default": "./dist/session/index.ts" },
    "./timesheet": { "types": "./dist/timesheet/index.d.ts", "default": "./dist/timesheet/index.ts" }
  }
}
```

---

## Quick-Referenz: Command erstellen

| Schritt | Datei | Befehl/Tool |
|---------|-------|-------------|
| 1. Typ | `@devora-code/api/<mod>/types/` | Interface schreiben |
| 2. Command-Type | `@devora-code/api/<mod>/commands/` | `Command<"mod:action">` schreiben |
| 3. Barrel | `@devora-code/api/<mod>/index.ts` | `export * from ...` |
| 4. Package | `@devora-code/api/package.json` | Export-Eintrag hinzufügen |
| 5. Handler | `devora-code-core/src/domain/<mod>/commands/` | `@RegisterCommand` + Service |
| 6. Import | `devora-code-core/src/main.ts` | Handler-Typ importieren |

Siehe [Skill: command-create](../.claude/skills/command-create/SKILL.md) für die detaillierte Anleitung.
