import type { ScenarioView } from "@sba/shared";
import { SensorCard } from "./SensorCard";

export function ZoneGrid({ view }: { view: ScenarioView }) {
  return (
    <section className="zone-grid">
      {view.zones.map((zone) => (
        <article key={zone.id} className="zone">
          <h2>{zone.name}</h2>
          <p className="zone-desc">{zone.description}</p>
          <div className="sensors">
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
