import { Line, LineChart, ReferenceLine, ResponsiveContainer, YAxis } from "recharts";
import { SENSORS, type EvaluatedReading } from "@sba/shared";

// A안: 실무에서 쓰던 방식처럼 안전 범위 기준선이 있는 차트 + 범위를 벗어나면 빨간 글자.
// 회사 화면을 복제하지 않고 일반적인 형태로 새로 만든 것이다.
export function SensorCard({ reading }: { reading: EvaluatedReading }) {
  const spec = SENSORS[reading.sensor];
  const value = reading.series[reading.series.length - 1];
  const data = reading.series.map((v, i) => ({ i, v }));

  const bounds = [spec.min, spec.max].filter((b): b is number => b !== undefined);
  const lo = Math.min(...reading.series, ...bounds);
  const hi = Math.max(...reading.series, ...bounds);
  const pad = (hi - lo) * 0.15 || 1;

  return (
    <div className="sensor">
      <div className="sensor-head">
        <span className="sensor-label">{spec.label}</span>
        <span className={`sensor-value ${reading.isAlarm ? "alarm" : ""}`}>
          {value}
          <small>{spec.unit}</small>
        </span>
      </div>
      <div className="sensor-chart">
        <ResponsiveContainer width="100%" height={56}>
          <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
            <YAxis hide domain={[lo - pad, hi + pad]} />
            {bounds.map((b) => (
              <ReferenceLine key={b} y={b} stroke="#9aa4b2" strokeDasharray="4 3" />
            ))}
            <Line
              type="monotone"
              dataKey="v"
              stroke="#3b6fd8"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="sensor-range">
        안전 범위: {spec.min !== undefined ? `${spec.min} 이상` : ""}
        {spec.min !== undefined && spec.max !== undefined ? " ~ " : ""}
        {spec.max !== undefined ? `${spec.max} 미만` : ""}
      </div>
    </div>
  );
}
