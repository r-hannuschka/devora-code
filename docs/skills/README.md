# Skills — Dokumentation & Referenz

Skills enthalten nur das **"was tun"** (Ablauf, Phasen, Entscheidungen). Das **"was ist und wie es funktioniert"** steht in den Docs unter [docs/](../).

## Regel

- **Skill = kurz.** Max 2-3 Zeilen Kontext pro Abschnitt.
- **Docs = alles.** Komplette API, Muster, Beispiele, Fehlerfälle.
- **Skill liest Docs ein** — via `cat docs/<datei>.md` — bevor es arbeitet.

## Docs-Index

| Doc | Enthält | Verwendet von |
|-----|---------|---------------|
| [commands.md](../commands.md) | Command-Architektur, Typen, Decorator, Routing, Response-Formate | `command-create` |

## Wie ein Skill Docs lädt

```
Phase 1 — Kontext laden

ALLE Dateien vorher lesen — das ist die Wahrheit:

# Für einen Command:
cat docs/commands.md

# Für eine neue Domain:
cat docs/commands.md
```

## Skill-Index

| Skill | Zweck | Docs |
|-------|-------|------|
| [command-create](../.claude/skills/command-create/SKILL.md) | Command anlegen (API-Typen → API-Command-Type → Core-Handler) | [commands.md](../commands.md) |
