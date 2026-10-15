import { SENSORS, ZONES, isOutOfRange } from "./sensors";
import type {
  Alarm,
  Briefing,
  BriefingLevel,
  Reading,
  RankedAlarm,
  Scenario,
  ScenarioView,
} from "./types";

// 규칙 엔진: "안전 범위를 벗어났는가"는 코드가 결정적으로 판정한다.
// AI는 이 결과를 받아 우선순위와 이유만 제안한다.

function last<T>(values: T[], offset = 0): T {
  return values[values.length - 1 - offset];
}

/** 안전 기준에서 벗어난 정도. 범위 폭(또는 기준값) 대비 비율 */
function deviationScore(reading: Reading, value: number): number {
  const spec = SENSORS[reading.sensor];
  if (spec.min !== undefined && value < spec.min) {
    const scale = spec.max !== undefined ? spec.max - spec.min : spec.min;
    return (spec.min - value) / scale;
  }
  if (spec.max !== undefined && value >= spec.max) {
    const scale = spec.min !== undefined ? spec.max - spec.min : spec.max;
    return (value - spec.max) / scale;
  }
  return 0;
}

export function evaluateScenario(scenario: Scenario): ScenarioView {
  const alarms: Alarm[] = [];

  const readings = scenario.readings.map((reading) => {
    const spec = SENSORS[reading.sensor];
    const value = last(reading.series);
    const direction = isOutOfRange(spec, value);

    if (direction) {
      const zone = ZONES.find((z) => z.id === reading.zoneId)!;
      alarms.push({
        id: `${scenario.id}-${reading.zoneId}-${reading.sensor}`,
        zoneId: reading.zoneId,
        zoneName: zone.name,
        sensor: reading.sensor,
        sensorLabel: spec.label,
        unit: spec.unit,
        value,
        min: spec.min,
        max: spec.max,
        direction,
        previousValue: last(reading.series, 1),
        change3m: Math.round((value - last(reading.series, 3)) * 10) / 10,
        deviationScore: Math.round(deviationScore(reading, value) * 1000) / 1000,
      });
    }

    return { ...reading, isAlarm: direction !== null };
  });

  const { readings: _readings, ...summary } = scenario;
  return { scenario: summary, zones: ZONES, readings, alarms };
}

function levelFor(score: number): BriefingLevel {
  if (score >= 0.2) return "즉시 대응";
  if (score >= 0.05) return "주의";
  return "관찰";
}

/**
 * 규칙 기반 대체 정렬. AI 브리핑을 쓸 수 없거나 검증에 실패했을 때 사용한다.
 * 기준에서 벗어난 정도가 큰 순서로만 정렬하므로, 센서 고장 같은 맥락은 고려하지 못한다.
 */
export function ruleBasedBriefing(alarms: Alarm[], notice?: string): Briefing {
  const ranked: RankedAlarm[] = [...alarms]
    .sort((a, b) => b.deviationScore - a.deviationScore)
    .map((alarm, index) => ({
      alarmId: alarm.id,
      rank: index + 1,
      level: levelFor(alarm.deviationScore),
      reason: `안전 기준에서 벗어난 정도가 ${index === 0 ? "가장 큽니다" : `${index + 1}번째로 큽니다`} (규칙 기반).`,
      action: `${alarm.zoneName}의 ${alarm.sensorLabel} 상태를 현장에서 확인하세요.`,
      confidence: "보통",
    }));

  return {
    source: "rules",
    summary:
      alarms.length === 0
        ? "현재 안전 범위를 벗어난 센서가 없습니다."
        : `안전 범위를 벗어난 센서 ${alarms.length}개를 기준 이탈 정도 순으로 정렬했습니다.`,
    ranked,
    notice,
  };
}
