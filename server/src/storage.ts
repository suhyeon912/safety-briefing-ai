import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Briefing, TestSession } from "@sba/shared";

// data/snapshots: 사용자 테스트에서 보여줄 AI 브리핑을 고정해 둔다(git에 포함).
//   모든 참가자가 같은 AI 응답을 보고, 테스트 중에는 API를 호출하지 않는다.
// data/test-sessions: 참가자 응답 기록(git 제외).
const SNAPSHOT_DIR = fileURLToPath(new URL("../../data/snapshots/", import.meta.url));
const SESSION_DIR = fileURLToPath(new URL("../../data/test-sessions/", import.meta.url));

export function readSnapshot(scenarioId: string): Briefing | null {
  const file = `${SNAPSHOT_DIR}${scenarioId}.json`;
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8")) as Briefing;
}

export function writeSnapshot(scenarioId: string, briefing: Briefing): void {
  mkdirSync(SNAPSHOT_DIR, { recursive: true });
  writeFileSync(`${SNAPSHOT_DIR}${scenarioId}.json`, JSON.stringify(briefing, null, 2) + "\n", "utf8");
}

export function saveSession(session: TestSession): string {
  mkdirSync(SESSION_DIR, { recursive: true });
  const stamp = session.finishedAt.replace(/[:.]/g, "-");
  const name = `${session.participantId}_${stamp}.json`;
  writeFileSync(`${SESSION_DIR}${name}`, JSON.stringify(session, null, 2) + "\n", "utf8");
  return name;
}

export function listSessions(): TestSession[] {
  if (!existsSync(SESSION_DIR)) return [];
  return readdirSync(SESSION_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(`${SESSION_DIR}${f}`, "utf8")) as TestSession);
}
