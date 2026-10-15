import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { SCENARIOS, evaluateScenario, type Briefing } from "@sba/shared";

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

const port = Number(process.env.API_PORT ?? 3001);
app.listen(port, () => {
  console.log(`server listening on http://localhost:${port}`);
});
