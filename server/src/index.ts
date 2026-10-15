import express from "express";
import { SCENARIOS, evaluateScenario, ruleBasedBriefing } from "@sba/shared";

const app = express();
app.use(express.json());

function findScenario(id: string) {
  return SCENARIOS.find((s) => s.id === id);
}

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

// M2에서 LLM 브리핑으로 교체한다. 지금은 규칙 기반 대체 경로만 동작한다.
app.post("/api/briefing", (req, res) => {
  const scenario = findScenario(String(req.body?.scenarioId ?? ""));
  if (!scenario) {
    res.status(404).json({ error: "시나리오를 찾을 수 없습니다." });
    return;
  }
  const { alarms } = evaluateScenario(scenario);
  res.json(ruleBasedBriefing(alarms, "AI 브리핑이 아직 연결되지 않아 기본 정렬을 표시합니다."));
});

const port = Number(process.env.API_PORT ?? 3001);
app.listen(port, () => {
  console.log(`server listening on http://localhost:${port}`);
});
