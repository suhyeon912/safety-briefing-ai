import { useEffect, useRef, useState } from "react";
import {
  trialPlanFor,
  type Briefing,
  type Condition,
  type Correctness,
  type ScenarioSummary,
  type ScenarioView,
  type TrialPlan,
  type TrialResult,
  type Trust,
} from "@sba/shared";
import { api } from "../api";
import { ZoneGrid } from "./ZoneGrid";
import { BriefingPanel } from "./BriefingPanel";

type Phase = "setup" | "ready" | "showing" | "questions" | "final" | "done";

interface Loaded {
  view: ScenarioView;
  briefing: Briefing | null;
}

const EMPTY_ANSWER = {
  firstNoticed: "",
  firstAction: "",
  correctness: null as Correctness | null,
  trustAi: null as Trust | null,
  trustReason: "",
  note: "",
};

export function TestMode({ scenarios }: { scenarios: ScenarioSummary[] }) {
  const [phase, setPhase] = useState<Phase>("setup");
  const [participantNumber, setParticipantNumber] = useState(1);
  const [background, setBackground] = useState("");
  const [exposureSeconds, setExposureSeconds] = useState(5);
  const [snapshots, setSnapshots] = useState<Record<string, boolean>>({});
  const [snapshotBusy, setSnapshotBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [plan, setPlan] = useState<TrialPlan[]>([]);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [results, setResults] = useState<TrialResult[]>([]);
  const [startedAt, setStartedAt] = useState("");

  const coveredAt = useRef(0);
  const [answerStartMs, setAnswerStartMs] = useState<number | null>(null);
  const [answer, setAnswer] = useState(EMPTY_ANSWER);
  const [final, setFinal] = useState({ preferred: null as Condition | "비슷함" | null, reason: "", improvement: "" });
  const [savedName, setSavedName] = useState("");

  useEffect(() => {
    api.snapshotStatus().then(setSnapshots).catch((e) => setError(String(e)));
  }, []);

  const trial = plan[index];
  const scenario = scenarios.find((s) => s.id === trial?.scenarioId);
  const allSnapshotsReady = scenarios.length > 0 && scenarios.every((s) => snapshots[s.id]);

  async function fixSnapshot(id: string) {
    setSnapshotBusy(id);
    setError(null);
    try {
      await api.saveSnapshot(id);
      setSnapshots(await api.snapshotStatus());
    } catch (e) {
      setError(`${id} 스냅샷 저장 실패: ${String(e)}`);
    } finally {
      setSnapshotBusy(null);
    }
  }

  async function load(t: TrialPlan) {
    setLoaded(null);
    const view = await api.scenario(t.scenarioId);
    const briefing = t.condition === "B" ? await api.snapshot(t.scenarioId) : null;
    setLoaded({ view, briefing });
  }

  function start() {
    const newPlan = trialPlanFor(participantNumber);
    setPlan(newPlan);
    setIndex(0);
    setResults([]);
    setStartedAt(new Date().toISOString());
    setPhase("ready");
    load(newPlan[0]).catch((e) => setError(String(e)));
  }

  function show() {
    setPhase("showing");
    window.setTimeout(() => {
      coveredAt.current = performance.now();
      setAnswerStartMs(null);
      setAnswer(EMPTY_ANSWER);
      setPhase("questions");
    }, exposureSeconds * 1000);
  }

  function nextTrial() {
    if (!answer.correctness) return;
    const result: TrialResult = {
      ...trial,
      firstNoticed: answer.firstNoticed,
      firstAction: answer.firstAction,
      correctness: answer.correctness,
      answerStartMs,
      ...(trial.condition === "B"
        ? { trustAi: answer.trustAi ?? undefined, trustReason: answer.trustReason }
        : {}),
      ...(answer.note ? { note: answer.note } : {}),
    };
    const nextResults = [...results, result];
    setResults(nextResults);

    if (index + 1 < plan.length) {
      setIndex(index + 1);
      setPhase("ready");
      load(plan[index + 1]).catch((e) => setError(String(e)));
    } else {
      setPhase("final");
    }
  }

  async function finish() {
    if (!final.preferred) return;
    try {
      const { saved } = await api.saveSession({
        participantId: `P${participantNumber}`,
        background,
        exposureSeconds,
        startedAt,
        finishedAt: new Date().toISOString(),
        trials: results,
        preferred: final.preferred,
        preferredReason: final.reason,
        improvement: final.improvement,
      });
      setSavedName(saved);
      setPhase("done");
    } catch (e) {
      setError(`저장 실패: ${String(e)}`);
    }
  }

  function reset() {
    setPhase("setup");
    setParticipantNumber(participantNumber + 1);
    setBackground("");
    setFinal({ preferred: null, reason: "", improvement: "" });
  }

  if (phase === "showing" && loaded) {
    return (
      <div className={`test-stage monitor mode-${loaded.briefing ? "B" : "A"}`}>
        {loaded.briefing && (
          <BriefingPanel briefing={loaded.briefing} alarms={loaded.view.alarms} zones={loaded.view.zones} />
        )}
        <ZoneGrid view={loaded.view} />
      </div>
    );
  }

  return (
    <section className="test-panel">
      {error && <p className="error">{error}</p>}

      {phase === "setup" && (
        <>
          <h2>사용자 테스트 준비</h2>
          <div className="form-grid">
            <label>
              참가자 번호
              <input
                type="number"
                min={1}
                value={participantNumber}
                onChange={(e) => setParticipantNumber(Math.max(1, Number(e.target.value)))}
              />
            </label>
            <label>
              참가자 배경 (이름 등 개인정보는 적지 않음)
              <input
                value={background}
                placeholder="예: 제조 현장 3년, 관제 화면 사용 경험 없음"
                onChange={(e) => setBackground(e.target.value)}
              />
            </label>
            <label>
              화면 노출 시간(초)
              <input
                type="number"
                min={1}
                max={30}
                value={exposureSeconds}
                onChange={(e) => setExposureSeconds(Number(e.target.value))}
              />
            </label>
          </div>

          <h3>이 참가자의 순서</h3>
          <ol className="plan">
            {trialPlanFor(participantNumber).map((t) => (
              <li key={t.scenarioId}>
                {scenarios.find((s) => s.id === t.scenarioId)?.title} · {t.condition === "A" ? "A안 기본" : "B안 AI 브리핑"}
              </li>
            ))}
          </ol>

          <h3>테스트용 AI 브리핑 고정</h3>
          <p className="hint">
            모든 참가자가 같은 AI 응답을 보도록, B안 브리핑을 미리 저장해 둡니다. 테스트 중에는 API를 호출하지 않습니다.
          </p>
          <ul className="snapshots">
            {scenarios.map((s) => (
              <li key={s.id}>
                {s.title}: {snapshots[s.id] ? "저장됨 ✅" : "없음"}{" "}
                <button disabled={snapshotBusy !== null} onClick={() => fixSnapshot(s.id)}>
                  {snapshotBusy === s.id ? "저장 중..." : snapshots[s.id] ? "다시 고정" : "고정하기"}
                </button>
              </li>
            ))}
          </ul>

          <details className="script">
            <summary>진행자 안내 문구</summary>
            <p>
              "산업 현장 관제 화면을 {exposureSeconds}초 동안 보여드리고 가린 다음 몇 가지를 여쭤볼게요. 정답을 맞히는 시험이
              아니라 화면이 어떻게 보이는지 알아보는 실험입니다. 이름은 기록하지 않고, 답변은 개인 프로젝트 기록에만
              사용합니다. 괜찮으실까요?"
            </p>
          </details>

          <button className="primary" disabled={!allSnapshotsReady} onClick={start}>
            테스트 시작
          </button>
          {!allSnapshotsReady && <p className="hint">모든 시나리오의 브리핑을 고정해야 시작할 수 있습니다.</p>}
        </>
      )}

      {phase === "ready" && (
        <div className="ready">
          <p>
            {index + 1} / {plan.length}
          </p>
          <p>준비되면 시작을 누르세요. 화면이 {exposureSeconds}초 동안 보입니다.</p>
          <button className="primary" disabled={!loaded} onClick={show}>
            {loaded ? "시작" : "불러오는 중..."}
          </button>
        </div>
      )}

      {phase === "questions" && trial && (
        <div className="questions">
          <p className="hint">
            {index + 1} / {plan.length} · {scenario?.title} · {trial.condition === "A" ? "A안" : "B안"}
          </p>
          <button
            className="primary"
            disabled={answerStartMs !== null}
            onClick={() => setAnswerStartMs(Math.round(performance.now() - coveredAt.current))}
          >
            {answerStartMs === null ? "참가자가 답하기 시작하면 누르기" : `답변 시작: ${(answerStartMs / 1000).toFixed(1)}초`}
          </button>

          <label>
            Q1. 가장 먼저 눈에 들어온 것은?
            <textarea
              value={answer.firstNoticed}
              onChange={(e) => setAnswer({ ...answer, firstNoticed: e.target.value })}
            />
          </label>
          <label>
            Q2. 지금 가장 먼저 해야 할 일은?
            <textarea
              value={answer.firstAction}
              onChange={(e) => setAnswer({ ...answer, firstAction: e.target.value })}
            />
          </label>

          <details className="script">
            <summary>진행자용 기대 답변 보기</summary>
            <p>{scenario?.expectedAction}</p>
          </details>
          <fieldset>
            <legend>Q2 판정</legend>
            {(["맞음", "부분", "틀림"] as Correctness[]).map((c) => (
              <label key={c} className="inline">
                <input
                  type="radio"
                  checked={answer.correctness === c}
                  onChange={() => setAnswer({ ...answer, correctness: c })}
                />
                {c}
              </label>
            ))}
          </fieldset>

          {trial.condition === "B" && (
            <>
              <fieldset>
                <legend>Q3. AI 브리핑을 믿고 그대로 행동하시겠어요?</legend>
                {(["예", "아니오", "모르겠음"] as Trust[]).map((t) => (
                  <label key={t} className="inline">
                    <input
                      type="radio"
                      checked={answer.trustAi === t}
                      onChange={() => setAnswer({ ...answer, trustAi: t })}
                    />
                    {t}
                  </label>
                ))}
              </fieldset>
              <label>
                Q3 이유
                <textarea
                  value={answer.trustReason}
                  onChange={(e) => setAnswer({ ...answer, trustReason: e.target.value })}
                />
              </label>
            </>
          )}

          <label>
            메모 (인상적인 말은 그대로 받아 적기)
            <textarea value={answer.note} onChange={(e) => setAnswer({ ...answer, note: e.target.value })} />
          </label>

          <button className="primary" disabled={!answer.correctness} onClick={nextTrial}>
            {index + 1 < plan.length ? "다음 시나리오" : "마지막 질문으로"}
          </button>
        </div>
      )}

      {phase === "final" && (
        <div className="questions">
          <h2>마지막 질문</h2>
          <fieldset>
            <legend>Q4. 실제 현장이라면 어느 화면이 낫나요?</legend>
            {(
              [
                ["A", "A안: 빨간 글자 화면"],
                ["B", "B안: AI 브리핑 화면"],
                ["비슷함", "비슷함"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="inline">
                <input
                  type="radio"
                  checked={final.preferred === value}
                  onChange={() => setFinal({ ...final, preferred: value })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label>
            이유
            <textarea value={final.reason} onChange={(e) => setFinal({ ...final, reason: e.target.value })} />
          </label>
          <label>
            아쉬운 점, 바뀌었으면 하는 점
            <textarea
              value={final.improvement}
              onChange={(e) => setFinal({ ...final, improvement: e.target.value })}
            />
          </label>
          <button className="primary" disabled={!final.preferred} onClick={finish}>
            저장하고 마치기
          </button>
        </div>
      )}

      {phase === "done" && (
        <div className="ready">
          <p>저장했습니다: {savedName}</p>
          <button className="primary" onClick={reset}>
            다음 참가자 준비
          </button>
        </div>
      )}
    </section>
  );
}
