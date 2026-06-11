import { appendFileSync } from "fs";
import { join } from "path";

const LOG_FILE = join(process.cwd(), "debug.log");
const ts = () => new Date().toISOString().slice(11, 23); // HH:MM:SS.mmm

export function debugLog(category: string, data: unknown) {
  const line = `[${ts()}] [${category}] ${typeof data === "string" ? data : JSON.stringify(data, null, 2)}\n`;
  appendFileSync(LOG_FILE, line);
}
