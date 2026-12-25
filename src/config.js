import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SESSION_DIR = path.join(__dirname, "..", "sessions");

export const OWNER_NUMBER = "5586XXXXXXXXX";

export const ATENDIMENTO = {
  artes: "5586XXXXXXXXX",
  digital: "5586XXXXXXXXX",
  outros: "5586XXXXXXXXX",
};

export const HANDOFF_PAUSE_MS = 48 * 60 * 60 * 1000; // 48 horas
export const HANDOFF_FILE = path.join(__dirname, "..", "handoff-pause.json");