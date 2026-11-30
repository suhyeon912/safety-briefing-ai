import { useState } from "react";
import type { Alarm, Briefing, Zone } from "@sba/shared";

interface Props {
  briefing: Briefing | null;
  alarms: Alarm[];
  zones: Zone[];
  /** 없으면 "새로 생성" 버튼을 숨긴다(테스트 모드) */
  onRegenerate?: () => void;
}

// B안: 화면 상단의 브리핑 패널. AI 응답은 "제안"이며 최종 판단은 사람이 한다.
// 현장에서 한눈에 읽히도록 카드에는 위치·값·권장 행동만 크게 두고,
// 이유와 불확실성 설명은 "이유 보기"를 눌러야 펼쳐진다(데이터는 그대로).
export function BriefingPanel({ briefing, alarms, zones, onRegenerate }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());

  if (!briefing) {
    return (
      <section className="briefing loading">
        <span className="spinner" aria-hidden /> AI가 경보를 정리하는 중...
      </section>
    );
  }

  const alarmById = new Map(alarms.map((a) => [a.id, a]));
  const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id;
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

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
              <strong>{zoneName(group.zoneId)} 복합 위험</strong>
              <span>{group.note}</span>
            </li>
          ))}
        </ul>
      )}

      <ol className="briefing-list">
        {briefing.ranked.map((item, index) => {
          const alarm = alarmById.get(item.alarmId);
          const isOpen = open.has(item.alarmId);
          return (
            <li key={item.alarmId} className={`briefing-item level-${item.level.replace(" ", "")}`}>
              <div className="briefing-item-body">
                <div className="briefing-item-head">
                  <span className="rank">{String(index + 1).padStart(2, "0")}</span>
                  <span className="level">{item.level}</span>
                  {item.uncertainty && <span className="check-tag">확인 필요</span>}
                  <span className="confidence">확신도 {item.confidence}</span>
                </div>
                <h3 className="briefing-item-title">
                  {alarm ? (
                    <>
                      <span className="where">
                        {alarm.zoneName} · {alarm.sensorLabel}
                      </span>
                      <span className="value">
                        {alarm.value}
                        <small>{alarm.unit}</small>
                      </span>
                    </>
                  ) : (
                    item.alarmId
                  )}
                </h3>
                <p className="action">{item.action}</p>
              </div>
              <div className="briefing-item-more">
                <button
                  className="more-toggle"
                  aria-expanded={isOpen}
                  onClick={() => toggle(item.alarmId)}
                >
                  {isOpen ? "이유 접기" : "이유 보기"}
                  <span className="chevron" aria-hidden>
                    {isOpen ? "▴" : "▾"}
                  </span>
                </button>
                {isOpen && (
                  <div className="more-body">
                    <p className="reason">{item.reason}</p>
                    {item.uncertainty && (
                      <p className="uncertainty">
                        <span className="uncertainty-label">확인 필요</span>
                        {item.uncertainty}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
