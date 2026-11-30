import type { CSSProperties } from "react";
import type { ScenarioView } from "@sba/shared";
import { SensorCard } from "./SensorCard";

export function ZoneGrid({ view }: { view: ScenarioView }) {
  // 구역마다 센서 개수가 달라도 같은 높이의 칸에 맞춰 줄을 맞춘다.
  const rows = Math.max(1, ...view.zones.map((z) => view.readings.filter((r) => r.zoneId === z.id).length));

  return (
    <section className="zone-grid">
      {view.zones.map((zone) => (
        <article key={zone.id} className="zone">
          <header className="zone-head">
            <h2>{zone.name}</h2>
            <p className="zone-desc">{zone.description}</p>
          </header>
          <div className="sensors" style={{ "--rows": rows } as CSSProperties}>
            {view.readings
              .filter((r) => r.zoneId === zone.id)
              .map((reading) => (
                <SensorCard key={reading.sensor} reading={reading} />
              ))}
          </div>
        </article>
      ))}
    </section>
  );
}
