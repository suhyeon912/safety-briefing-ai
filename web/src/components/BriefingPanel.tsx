import type { Alarm, Briefing } from "@sba/shared";

// B안: 화면 상단의 브리핑 패널. AI 응답은 "제안"이며 최종 판단은 사람이 한다.
export function BriefingPanel({ briefing, alarms }: { briefing: Briefing | null; alarms: Alarm[] }) {
  if (!briefing) {
    return <section className="briefing loading">브리핑을 준비하는 중...</section>;
  }

  const alarmById = new Map(alarms.map((a) => [a.id, a]));

  return (
    <section className="briefing">
      <div className="briefing-head">
        <span className={`badge ${briefing.source}`}>
          {briefing.source === "ai" ? "AI 제안" : "기본 정렬"}
        </span>
        <p className="briefing-summary">{briefing.summary}</p>
      </div>
      {briefing.notice && <p className="briefing-notice">{briefing.notice}</p>}
      <ol className="briefing-list">
        {briefing.ranked.map((item) => {
          const alarm = alarmById.get(item.alarmId);
          return (
            <li key={item.alarmId} className={`level-${item.level.replace(" ", "")}`}>
              <div className="briefing-item-head">
                <span className="level">{item.level}</span>
                <strong>
                  {alarm ? `${alarm.zoneName} · ${alarm.sensorLabel} ${alarm.value}${alarm.unit}` : item.alarmId}
                </strong>
                <span className="confidence">확신도 {item.confidence}</span>
              </div>
              <p className="reason">{item.reason}</p>
              <p className="action">→ {item.action}</p>
              {item.uncertainty && <p className="uncertainty">⚠ {item.uncertainty}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
