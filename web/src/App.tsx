import { useEffect, useState } from "react";
import type { Briefing, ScenarioSummary, ScenarioView } from "@sba/shared";
import { api } from "./api";
import { ZoneGrid } from "./components/ZoneGrid";
import { BriefingPanel } from "./components/BriefingPanel";
import { TestMode } from "./components/TestMode";
import { ResultsView } from "./components/ResultsView";

type Page = "monitor" | "test" | "results";
type Mode = "A" | "B";

export default function App() {
  const [page, setPage] = useState<Page>("monitor");
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [scenarioId, setScenarioId] = useState<string>("");
  const [mode, setMode] = useState<Mode>("A");
  const [view, setView] = useState<ScenarioView | null>(null);
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .scenarios()
      .then((list) => {
        setScenarios(list);
        if (list.length > 0) setScenarioId(list[0].id);
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!scenarioId) return;
    setView(null);
    api.scenario(scenarioId).then(setView).catch((e) => setError(String(e)));
  }, [scenarioId]);

  useEffect(() => {
    setBriefing(null);
    if (!scenarioId || mode !== "B" || page !== "monitor") return;
    let cancelled = false;
    api
      .briefing(scenarioId)
      .then((b) => !cancelled && setBriefing(b))
      .catch((e) => setError(String(e)));
    return () => {
      cancelled = true;
    };
  }, [scenarioId, mode, page]);

  function regenerate() {
    setBriefing(null);
    api.briefing(scenarioId, true).then(setBriefing).catch((e) => setError(String(e)));
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>
          안전 관제<span className="tag">가상 데이터</span>
        </h1>
        <nav className="pages" aria-label="화면 선택">
          <button className={page === "monitor" ? "active" : ""} onClick={() => setPage("monitor")}>
            관제 화면
          </button>
          <button className={page === "test" ? "active" : ""} onClick={() => setPage("test")}>
            테스트 모드
          </button>
          <button className={page === "results" ? "active" : ""} onClick={() => setPage("results")}>
            테스트 결과
          </button>
        </nav>
        {page === "monitor" && (
          <div className="controls">
            <label>
              시나리오
              <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)}>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="mode-toggle" role="group" aria-label="화면 방식">
              <button className={mode === "A" ? "active" : ""} onClick={() => setMode("A")}>
                A안 기본
              </button>
              <button className={mode === "B" ? "active" : ""} onClick={() => setMode("B")}>
                B안 AI 브리핑
              </button>
            </div>
          </div>
        )}
      </header>

      {error && <p className="error">불러오기 실패: {error}</p>}

      {page === "monitor" && view && (
        <main className={`monitor mode-${mode}`}>
          {mode === "B" && (
            <BriefingPanel
              briefing={briefing}
              alarms={view.alarms}
              zones={view.zones}
              onRegenerate={regenerate}
            />
          )}
          <ZoneGrid view={view} />
        </main>
      )}

      {page === "test" && <TestMode scenarios={scenarios} />}
      {page === "results" && <ResultsView scenarios={scenarios} />}
    </div>
  );
}
