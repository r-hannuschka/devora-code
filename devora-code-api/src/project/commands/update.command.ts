import type { Command } from "../../core";
import type { UpdateProjectResponse } from "../types/project-update-entry";

/** Aktuell geöffnetes Projekt neu aus settings berechnen – kein Payload */
export type UpdateProjectCommand = Command<"project:update">;

/** Response eines `project:update` Commands */
export type { UpdateProjectResponse };
