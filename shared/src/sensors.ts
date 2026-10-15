import type { SensorSpec, SensorType, Zone } from "./types";

// ⚠️ 기준값 메모
// - 산소·황화수소·일산화탄소: 산업안전보건기준에 관한 규칙의 "적정공기" 정의로 알고 있는 값.
//   법령 원문으로 확인한 뒤 basis 를 출처로 바꾼다. 확인 전까지는 "확인 필요".
// - 온도·소음: 이 실험을 위해 임의로 정한 값. 실제 안전 기준이 아니다.
export const SENSORS: Record<SensorType, SensorSpec> = {
  o2: {
    type: "o2",
    label: "산소 농도",
    unit: "%",
    min: 18,
    max: 23.5,
    basis: "적정공기 기준(법령 원문 확인 필요)",
  },
  h2s: {
    type: "h2s",
    label: "황화수소",
    unit: "ppm",
    max: 10,
    basis: "적정공기 기준(법령 원문 확인 필요)",
  },
  co: {
    type: "co",
    label: "일산화탄소",
    unit: "ppm",
    max: 30,
    basis: "적정공기 기준(법령 원문 확인 필요)",
  },
  temperature: {
    type: "temperature",
    label: "온도",
    unit: "°C",
    max: 35,
    basis: "실험용 임의 기준",
  },
  noise: {
    type: "noise",
    label: "소음",
    unit: "dB",
    max: 90,
    basis: "실험용 임의 기준",
  },
};

export const ZONES: Zone[] = [
  { id: "z1", name: "1구역 작업장", description: "실내 조립 작업장" },
  { id: "z2", name: "2구역 저장고", description: "자재·연료 보관 창고" },
  { id: "z3", name: "3구역 밀폐공간", description: "저장 탱크 내부 점검 작업" },
  { id: "z4", name: "4구역 야외 야적장", description: "야외 자재 적재 구역" },
];

export function isOutOfRange(spec: SensorSpec, value: number): "below" | "above" | null {
  if (spec.min !== undefined && value < spec.min) return "below";
  if (spec.max !== undefined && value >= spec.max) return "above";
  return null;
}
