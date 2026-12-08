import type { ProjectEntry } from "../types/project-entry";
import type { Command } from "../../core";

/** Alle registrierten Projekte abfragen – kein Payload */
export type ListProjectsCommand = Command<"project:list">;

/** Response eines `project:list` Commands */
export type ListProjectsResponse = ProjectEntry[];
