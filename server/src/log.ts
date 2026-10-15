import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// AI 응답을 모두 남긴다. "AI가 틀렸던 사례"를 찾는 재료가 된다.
const LOG_DIR = fileURLToPath(new URL("../../logs/", import.meta.url));
const LOG_FILE = `${LOG_DIR}ai-briefings.jsonl`;

export function appendLog(entry: Record<string, unknown>): void {
  mkdirSync(LOG_DIR, { recursive: true });
  appendFileSync(LOG_FILE, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n", "utf8");
}
