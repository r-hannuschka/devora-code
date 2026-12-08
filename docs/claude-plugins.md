# Lokale Claude Code Plugins & Skills einrichten (`devora-code`)

Diese Anleitung beschreibt, wie lokale Projekt-Skills mit eigenem Namespace (z. B. `/devora-code:command-create`) in Claude Code bereitgestellt und im Projekt aktiviert werden.

---

## 1. Warum ein lokales Plugin statt `.claude/skills/`?

* **Echter Namespace (`:`):** Claude Code vergibt den Doppelpunkt-Namespace (`<plugin>:<skill>`) offiziell nur über Plugins (anhand des `name`-Felds in der `plugin.json`).
* **Keine Linter-Warnungen:** In `.claude/skills/` muss der Ordnername exakt dem Skill-Namen entsprechen. Da Ordner auf vielen Betriebssystemen keinen Doppelpunkt enthalten dürfen, vermeidet das Plugin-Setup Editor-Warnungen.
* **Skalierbarkeit:** Alle zukünftigen Skills im Ordner `skills/` erhalten automatisch den Prefix `/devora-code:...`.

---

## 2. Verzeichnisstruktur

Im Projekt-Root muss exakt folgende Struktur vorliegen (beachte den führenden Punkt bei `.claude-plugin`):

```text
.claude/
├── settings.json                          # Projekt-Aktivierung (im Git eingecheckt)
└── plugins/
    ├── .claude-plugin/
    │   └── marketplace.json               # Katalog des lokalen Marketplaces
    └── devora-code/
        ├── .claude-plugin/
        │   └── plugin.json                # Plugin-Manifest (definiert den Namespace)
        └── skills/
            └── command-create/
                ├── SKILL.md               # Skill-Definition (name: command-create)
                └── CONTEXT.md             # Architektur-Cheat-Sheet
```

---

## 3. Konfigurationsdateien

### A) `.claude/plugins/.claude-plugin/marketplace.json`
Registriert das Verzeichnis `.claude/plugins` als lokalen Plugin-Katalog:

```json
{
  "name": "devora-local",
  "owner": {
    "name": "Devora Code"
  },
  "plugins": [
    {
      "name": "devora-code",
      "source": "./devora-code",
      "description": "Architektur-Skills für @devora-code"
    }
  ]
}
```

### B) `.claude/plugins/devora-code/.claude-plugin/plugin.json`
Definiert den Plugin-Namen (ergibt den Prefix `/devora-code:`) und das Skill-Verzeichnis:

```json
{
  "name": "devora-code",
  "version": "1.0.0",
  "description": "Architektur-Skills für @devora-code",
  "skills": "./skills/"
}
```

### C) `.claude/settings.json`
Aktiviert den lokalen Marketplace und das Plugin für das Projekt (relative Pfade beziehen sich immer auf das **Projekt-Root**, nicht auf `.claude/`):

```json
{
  "extraKnownMarketplaces": {
    "devora-local": {
      "source": {
        "source": "directory",
        "path": "./.claude/plugins"
      }
    }
  },
  "enabledPlugins": {
    "devora-code@devora-local": true
  }
}
```

---

## 4. Einmalige Aktivierung pro Entwickler-Maschine

> **Wichtig:** Ein reiner Eintrag in der `.claude/settings.json` registriert lokale `directory`-Marketplaces in Claude Code nicht immer automatisch in der lokalen Benutzer-Datenbank.

Führe nach dem Klonen des Repositories einmalig im Projekt-Root folgende Befehle aus:

```bash
claude plugin marketplace add ./.claude/plugins
claude plugin install devora-code@devora-local --scope project
```

Anschließend steht der Skill in Claude Code unter **`/devora-code:command-create`** zur Verfügung.

---

## 5. Neue Skills hinzufügen & aktualisieren

1. **Neuen Skill anlegen:** Erstelle einen neuen Unterordner unter `.claude/plugins/devora-code/skills/<skill-name>/` mit einer `SKILL.md` (im Frontmatter `name: <skill-name>` setzen).
2. **Änderungen neu laden:** In einer laufenden Claude-Code-Session `/reload-plugins` ausführen, damit neue oder geänderte Skills sofort aktiv werden.
3. **Struktur prüfen (Troubleshooting):**
   ```bash
   claude plugin validate ./.claude/plugins
   ```
