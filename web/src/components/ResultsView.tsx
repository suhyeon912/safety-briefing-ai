import { useEffect, useState } from "react";
import type { Condition, ScenarioSummary, TestSession, TrialResult } from "@sba/shared";
import { api } from "../api";

function summarize(trials: TrialResult[]) {
  const count = (c: string) => trials.filter((t) => t.correctness === c).length;
  const times = trials.map((t) => t.answerStartMs).filter((ms): ms is number => ms !== null);
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length / 1000 : null;
  return { n: trials.length, right: count("맞음"), partial: count("부분"), wrong: count("틀림"), avg };
}

export function ResultsView({ scenarios }: { scenarios: ScenarioSummary[] }) {
  const [sessions, setSessions] = useState<TestSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.sessions().then(setSessions).catch((e) => setError(String(e)));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!sessions) return <p className="hint">불러오는 중...</p>;
  if (sessions.length === 0) return <p className="hint">아직 저장된 테스트 기록이 없습니다.</p>;

  const all = sessions.flatMap((s) => s.trials.map((t) => ({ ...t, participantId: s.participantId })));
  const conditions: Condition[] = ["A", "B"];
  const preferred = (v: string) => sessions.filter((s) => s.preferred === v).length;

  return (
    <section className="test-panel">
      <h2>테스트 결과 ({sessions.length}명)</h2>
      <p className="hint">소수 인원의 비공식 테스트입니다. 숫자보다 참가자의 말과 틀린 가설을 함께 보세요.</p>

      <h3>시나리오 × 화면</h3>
      <table className="results">
        <thead>
          <tr>
            <th>시나리오</th>
            {conditions.map((c) => (
              <th key={c}>{c}안 (맞음/부분/틀림 · 평균 답변 시작)</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scenarios.map((s) => (
            <tr key={s.id}>
              <td>{s.title}</td>
              {conditions.map((c) => {
                const r = summarize(all.filter((t) => t.scenarioId === s.id && t.condition === c));
                return (
                  <td key={c}>
                    {r.n === 0
                      ? "-"
                      : `${r.right}/${r.partial}/${r.wrong} · ${r.avg === null ? "-" : `${r.avg.toFixed(1)}초`}`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h3>선호</h3>
      <p>
        A안 {preferred("A")}명 · B안 {preferred("B")}명 · 비슷함 {preferred("비슷함")}명
      </p>

      <h3>응답 원문</h3>
      <table className="results">
        <thead>
          <tr>
            <th>참가자</th>
            <th>시나리오</th>
            <th>화면</th>
            <th>먼저 본 것</th>
            <th>먼저 할 일</th>
            <th>판정</th>
            <th>AI 신뢰</th>
            <th>메모</th>
          </tr>
        </thead>
        <tbody>
          {all.map((t, i) => (
            <tr key={i}>
              <td>{t.participantId}</td>
              <td>{t.scenarioId}</td>
              <td>{t.condition}</td>
              <td>{t.firstNoticed}</td>
              <td>{t.firstAction}</td>
              <td>{t.correctness}</td>
              <td>{t.trustAi ? `${t.trustAi} ${t.trustReason ?? ""}` : "-"}</td>
              <td>{t.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>참가자 의견</h3>
      <ul>
        {sessions.map((s) => (
          <li key={s.participantId + s.finishedAt}>
            <strong>{s.participantId}</strong> ({s.background || "배경 미기록"}) · 선호 {s.preferred}: {s.preferredReason}
            {s.improvement && <> / 개선: {s.improvement}</>}
          </li>
        ))}
      </ul>
    </section>
  );
}
