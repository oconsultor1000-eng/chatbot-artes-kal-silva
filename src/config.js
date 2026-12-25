import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SESSION_DIR = path.join(__dirname, "..", "sessions");
export const OWNER_NUMBER = "5586981368849";

export const HANDOFF_PAUSE_MS = 48 * 60 * 60 * 1000;
export const HANDOFF_FILE = path.join(__dirname, "..", "handoff-pause.json");

export const ATENDIMENTO = {
  artes:   "5586981368849",
  cursos:  "5586981368849",
  digital: "5586981368849",
  outros:  "5586981368849",
};
