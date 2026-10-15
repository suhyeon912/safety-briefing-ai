export type SensorType = "o2" | "h2s" | "co" | "temperature" | "noise";

export interface SensorSpec {
  type: SensorType;
  label: string;
  unit: string;
  /** 이 값 미만이면 위험 */
  min?: number;
  /** 이 값 이상이면 위험 */
  max?: number;
  /** 기준값의 근거. 법령 원문 확인 전에는 "확인 필요"로 둔다 */
  basis: string;
}

export interface Zone {
  id: string;
  name: string;
  description: string;
}

/** 한 구역, 한 센서의 최근 측정값. 1분 간격이며 마지막 값이 현재 값 */
export interface Reading {
  zoneId: string;
  sensor: SensorType;
  series: number[];
}

export interface Scenario {
  id: string;
  title: string;
  /** 진행자용 설명. 테스트 참가자에게는 보여주지 않는다 */
  description: string;
  /** 이 시나리오로 확인하려는 것 */
  purpose: string;
  /** 진행자용 기대 답변. 참가자의 "가장 먼저 할 일"을 판정할 때 참고한다 */
  expectedAction: string;
  readings: Reading[];
}

export interface Alarm {
  id: string;
  zoneId: string;
  zoneName: string;
  sensor: SensorType;
  sensorLabel: string;
  unit: string;
  value: number;
  min?: number;
  max?: number;
  direction: "below" | "above";
  previousValue: number;
  /** 최근 3분 동안의 변화량 */
  change3m: number;
  /** 안전 기준에서 벗어난 정도(정규화). 규칙 기반 정렬에 사용 */
  deviationScore: number;
}

export interface EvaluatedReading extends Reading {
  isAlarm: boolean;
}

export interface ScenarioSummary {
  id: string;
  title: string;
  description: string;
  purpose: string;
  expectedAction: string;
}

// ── 사용자 테스트 ─────────────────────────────────────────

export type Condition = "A" | "B";

export interface TrialPlan {
  scenarioId: string;
  condition: Condition;
}

export type Correctness = "맞음" | "부분" | "틀림";
export type Trust = "예" | "아니오" | "모르겠음";

export interface TrialResult extends TrialPlan {
  firstNoticed: string;
  firstAction: string;
  correctness: Correctness;
  /** 화면을 가린 뒤 참가자가 답하기 시작할 때까지 걸린 시간(진행자가 버튼으로 기록, 대략값) */
  answerStartMs: number | null;
  /** B안에서만: AI 브리핑을 믿고 그대로 행동하겠는가 */
  trustAi?: Trust;
  trustReason?: string;
  note?: string;
}

export interface TestSession {
  participantId: string;
  /** 현장 근무 경험 등 참가자 배경(이름 등 개인정보는 적지 않는다) */
  background: string;
  exposureSeconds: number;
  startedAt: string;
  finishedAt: string;
  trials: TrialResult[];
  preferred: Condition | "비슷함";
  preferredReason: string;
  improvement: string;
}

export interface ScenarioView {
  scenario: ScenarioSummary;
  zones: Zone[];
  readings: EvaluatedReading[];
  alarms: Alarm[];
}

export type BriefingLevel = "즉시 대응" | "주의" | "관찰";
export type Confidence = "높음" | "보통" | "낮음";

export interface RankedAlarm {
  alarmId: string;
  rank: number;
  level: BriefingLevel;
  reason: string;
  action: string;
  confidence: Confidence;
  uncertainty?: string;
}

export interface GroupedRisk {
  zoneId: string;
  alarmIds: string[];
  note: string;
}

export interface Briefing {
  /** ai: LLM이 만든 브리핑 / rules: 규칙 기반 대체 정렬 */
  source: "ai" | "rules";
  summary: string;
  ranked: RankedAlarm[];
  groupedRisks?: GroupedRisk[];
  /** 대체 경로로 내려왔을 때 화면에 보여줄 안내 */
  notice?: string;
}
