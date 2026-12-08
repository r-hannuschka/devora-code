import type { Command } from "../../core";

/** Projekt-Registry bereinigen (stale Einträge entfernen) – kein Payload */
export type CleanProjectsCommand = Command<"project:clean">;

/** Response: true wenn Einträge entfernt wurden, false wenn nichts zu tun */
export type CleanProjectsResponse = boolean;
