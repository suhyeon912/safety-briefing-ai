import { SCENARIOS } from "./scenarios";
import type { Condition, TrialPlan } from "./types";

// 한 참가자가 같은 시나리오를 A안·B안으로 두 번 보면, 두 번째에는 답을 이미 알고 있다.
// 그래서 참가자마다 시나리오를 한 번씩만 보여주고, A안·B안을 번갈아 배정한다.
//   홀수 참가자: S1-A, S2-B, S3-A, S4-B
//   짝수 참가자: S1-B, S2-A, S3-B, S4-A
// 참가자가 짝수 명이면 모든 시나리오가 A안과 B안으로 같은 횟수만큼 보인다.
export function trialPlanFor(participantNumber: number): TrialPlan[] {
  const startWithA = participantNumber % 2 === 1;
  return SCENARIOS.map((scenario, index) => {
    const isA = index % 2 === 0 ? startWithA : !startWithA;
    const condition: Condition = isA ? "A" : "B";
    return { scenarioId: scenario.id, condition };
  });
}
