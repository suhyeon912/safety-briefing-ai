import type { Alarm, Briefing, Zone } from "@sba/shared";

interface Props {
  briefing: Briefing | null;
  alarms: Alarm[];
  zones: Zone[];
  /** 없으면 "새로 생성" 버튼을 숨긴다(테스트 모드) */
  onRegenerate?: () => void;
}

// B안: 화면 상단의 브리핑 패널. AI 응답은 "제안"이며 최종 판단은 사람이 한다.
export function BriefingPanel({ briefing, alarms, zones, onRegenerate }: Props) {
  if (!briefing) {
    return <section className="briefing loading">AI가 경보를 정리하는 중...</section>;
  }

  const alarmById = new Map(alarms.map((a) => [a.id, a]));
  const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id;

  return (
    <section className="briefing">
      <div className="briefing-head">
        <span className={`badge ${briefing.source}`}>
          {briefing.source === "ai" ? "AI 제안" : "기본 정렬"}
        </span>
        <p className="briefing-summary">{briefing.summary}</p>
        {onRegenerate && (
          <button className="regenerate" onClick={onRegenerate} title="AI 브리핑을 새로 생성합니다(비용 발생)">
            새로 생성
          </button>
        )}
      </div>
      {briefing.notice && <p className="briefing-notice">{briefing.notice}</p>}

      {briefing.groupedRisks && briefing.groupedRisks.length > 0 && (
        <ul className="grouped-risks">
          {briefing.groupedRisks.map((group) => (
            <li key={group.zoneId}>
              <strong>{zoneName(group.zoneId)} 복합 위험</strong> · {group.note}
            </li>
          ))}
        </ul>
      )}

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
