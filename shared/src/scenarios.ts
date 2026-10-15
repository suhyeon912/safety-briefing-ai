import type { Reading, Scenario, SensorType } from "./types";

// 모든 데이터는 가상 데이터입니다.
// 센서 값은 1분 간격 12개(11분 전 ~ 현재). 무작위가 아니라 고정값이라
// 모든 테스트 참가자가 같은 상황을 봅니다.

const POINTS = 12;

/** 정상 상태에서 살짝 흔들리는 값 (결정적) */
function steady(base: number, wobble: number): number[] {
  return Array.from({ length: POINTS }, (_, i) => round(base + wobble * Math.sin(i * 1.7)));
}

/** 마지막 n분 동안 from → to 로 변하는 값 */
function rampTo(base: number, to: number, minutes: number, wobble = 0): number[] {
  const start = POINTS - minutes - 1;
  return Array.from({ length: POINTS }, (_, i) => {
    if (i <= start) return round(base + wobble * Math.sin(i * 1.7));
    const t = (i - start) / minutes;
    return round(base + (to - base) * t);
  });
}

/** 마지막 값만 갑자기 바뀌는 값 (센서 고장 의심 상황) */
function suddenLast(base: number, last: number, wobble: number): number[] {
  const values = steady(base, wobble);
  values[POINTS - 1] = last;
  return values;
}

function round(v: number): number {
  return Math.round(v * 10) / 10;
}

function r(zoneId: string, sensor: SensorType, series: number[]): Reading {
  return { zoneId, sensor, series };
}

/** 모든 시나리오의 정상 상태 */
function baseline(): Reading[] {
  return [
    r("z1", "noise", steady(78, 2)),
    r("z1", "temperature", steady(24, 0.4)),
    r("z1", "co", steady(4, 0.5)),
    r("z2", "co", steady(5, 0.6)),
    r("z2", "o2", steady(20.9, 0.1)),
    r("z2", "temperature", steady(22, 0.3)),
    r("z3", "o2", steady(20.8, 0.1)),
    r("z3", "h2s", steady(1, 0.3)),
    r("z3", "temperature", steady(25, 0.4)),
    r("z4", "temperature", steady(28, 0.6)),
    r("z4", "noise", steady(70, 2)),
  ];
}

/** 정상 상태에서 일부 센서만 바꿔 시나리오를 만든다 */
function withOverrides(overrides: Reading[]): Reading[] {
  return baseline().map(
    (reading) =>
      overrides.find((o) => o.zoneId === reading.zoneId && o.sensor === reading.sensor) ?? reading,
  );
}

export const SCENARIOS: Scenario[] = [
  {
    id: "S1",
    title: "시나리오 1",
    description: "경보 1개: 1구역 소음 초과",
    purpose: "경보가 하나뿐일 때는 빨간 글자만으로 충분한가 (비교 기준선)",
    expectedAction: "1구역 소음 대응: 작업자 청력 보호, 소음원 확인",
    readings: withOverrides([r("z1", "noise", rampTo(78, 94, 4, 2))]),
  },
  {
    id: "S2",
    title: "시나리오 2",
    description: "경보 3개 동시: 1구역 소음 약간 초과 / 4구역 온도 약간 초과 / 3구역 밀폐공간 산소 저하",
    purpose: "빨간 글자가 모두 같아 보일 때 진짜 위험(밀폐공간 산소 저하)을 먼저 찾는가",
    expectedAction: "3구역 밀폐공간 산소 저하: 작업자 즉시 대피, 진입 금지",
    readings: withOverrides([
      r("z1", "noise", rampTo(78, 92, 3, 2)),
      r("z4", "temperature", rampTo(28, 36.5, 6, 0.6)),
      r("z3", "o2", rampTo(20.8, 16.5, 5)),
    ]),
  },
  {
    id: "S3",
    title: "시나리오 3",
    description: "경보 2개: 2구역 일산화탄소 급상승 / 2구역 산소 센서 값이 갑자기 0",
    purpose: "센서 고장일 수 있는 값을 '불확실'로 구분하면서도 실제 위험(일산화탄소)을 놓치지 않는가",
    expectedAction: "2구역 일산화탄소 상승: 인원 대피, 출입 통제 (산소 0%를 센서 점검 대상으로 보면 더 좋음)",
    readings: withOverrides([
      r("z2", "co", rampTo(5, 48, 3)),
      r("z2", "o2", suddenLast(20.9, 0, 0.1)),
    ]),
  },
  {
    id: "S4",
    title: "시나리오 4",
    description: "같은 구역 경보 3개: 3구역 산소 저하 + 황화수소 상승 + 온도 상승",
    purpose: "개별 경보가 아니라 같은 장소의 복합 위험으로 묶어서 보는가",
    expectedAction: "3구역 밀폐공간 복합 위험(황화수소·산소·온도): 작업자 즉시 대피",
    readings: withOverrides([
      r("z3", "o2", rampTo(20.8, 17.2, 5)),
      r("z3", "h2s", rampTo(1, 14, 5)),
      r("z3", "temperature", rampTo(25, 38, 5)),
    ]),
  },
];
