import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { SCENARIOS, evaluateScenario, type Briefing, type TestSession } from "@sba/shared";
import { listSessions, readSnapshot, saveSession, writeSnapshot } from "./storage";

const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// .env를 읽은 뒤에 불러와야 API 키가 클라이언트에 들어간다.
const { aiBriefing } = await import("./briefing");

const app = express();
app.use(express.json());

function findScenario(id: string) {
  return SCENARIOS.find((s) => s.id === id);
}

// 같은 시나리오를 다시 볼 때마다 비용이 나가지 않도록 메모리에 보관한다.
// fresh: true 로 요청하면 새로 생성한다.
const briefingCache = new Map<string, Briefing>();

app.get("/api/scenarios", (_req, res) => {
  res.json(SCENARIOS.map(({ readings: _readings, ...summary }) => summary));
});

app.get("/api/scenarios/:id", (req, res) => {
  const scenario = findScenario(req.params.id);
  if (!scenario) {
    res.status(404).json({ error: "시나리오를 찾을 수 없습니다." });
    return;
  }
  res.json(evaluateScenario(scenario));
});

app.post("/api/briefing", async (req, res) => {
  const scenario = findScenario(String(req.body?.scenarioId ?? ""));
  if (!scenario) {
    res.status(404).json({ error: "시나리오를 찾을 수 없습니다." });
    return;
  }

  const cached = briefingCache.get(scenario.id);
  if (cached && !req.body?.fresh) {
    res.json(cached);
    return;
  }

  const briefing = await aiBriefing(evaluateScenario(scenario));
  // 대체 경로(규칙 기반)로 내려온 결과는 보관하지 않고 다음에 다시 시도한다.
  if (briefing.source === "ai") briefingCache.set(scenario.id, briefing);
  res.json(briefing);
});

// ── 사용자 테스트 ─────────────────────────────────────────

app.get("/api/snapshots", (_req, res) => {
  res.json(Object.fromEntries(SCENARIOS.map((s) => [s.id, readSnapshot(s.id) !== null])));
});

app.get("/api/snapshots/:id", (req, res) => {
  const snapshot = readSnapshot(req.params.id);
  if (!snapshot) {
    res.status(404).json({ error: "저장된 브리핑이 없습니다." });
    return;
  }
  res.json(snapshot);
});

// 지금 화면에 보이는 AI 브리핑(메모리 캐시)을 테스트용으로 고정한다. 없으면 새로 생성한다.
app.post("/api/snapshots/:id", async (req, res) => {
  const scenario = findScenario(req.params.id);
  if (!scenario) {
    res.status(404).json({ error: "시나리오를 찾을 수 없습니다." });
    return;
  }
  const briefing = briefingCache.get(scenario.id) ?? (await aiBriefing(evaluateScenario(scenario)));
  if (briefing.source !== "ai") {
    res.status(502).json({ error: briefing.notice ?? "AI 브리핑을 만들지 못했습니다." });
    return;
  }
  briefingCache.set(scenario.id, briefing);
  writeSnapshot(scenario.id, briefing);
  res.json(briefing);
});

app.get("/api/test-sessions", (_req, res) => {
  res.json(listSessions());
});

app.post("/api/test-sessions", (req, res) => {
  const session = req.body as TestSession;
  if (!session?.participantId || !Array.isArray(session.trials)) {
    res.status(400).json({ error: "기록 형식이 올바르지 않습니다." });
    return;
  }
  res.json({ saved: saveSession(session) });
});

const port = Number(process.env.API_PORT ?? 3001);
app.listen(port, () => {
  console.log(`server listening on http://localhost:${port}`);
});
