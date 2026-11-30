import { Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, YAxis } from "recharts";
import { SENSORS, type EvaluatedReading } from "@sba/shared";

// A안: 실무에서 쓰던 방식처럼 안전 범위 기준선이 있는 차트 + 범위를 벗어나면 빨간 글자.
// 회사 화면을 복제하지 않고 일반적인 형태로 새로 만든 것이다.
// 정렬·강조 없이 값만 빨갛게 바뀌는 성격은 그대로 둔다(B안과의 비교 기준).
export function SensorCard({ reading }: { reading: EvaluatedReading }) {
  const spec = SENSORS[reading.sensor];
  const value = reading.series[reading.series.length - 1];
  const data = reading.series.map((v, i) => ({ i, v }));
  const last = data.length - 1;

  const bounds = [spec.min, spec.max].filter((b): b is number => b !== undefined);
  const lo = Math.min(...reading.series, ...bounds);
  const hi = Math.max(...reading.series, ...bounds);
  const pad = (hi - lo) * 0.15 || 1;
  const domain: [number, number] = [lo - pad, hi + pad];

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
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 6, bottom: 6, left: 6 }}>
            <YAxis hide domain={domain} />
            <ReferenceArea
              y1={spec.min ?? domain[0]}
              y2={spec.max ?? domain[1]}
              fill="#1b2232"
              fillOpacity={1}
              stroke="none"
              ifOverflow="hidden"
            />
            {bounds.map((b) => (
              <ReferenceLine key={b} y={b} stroke="#3a4558" strokeDasharray="3 3" />
            ))}
            <Line
              type="monotone"
              dataKey="v"
              stroke="#4fd1c5"
              strokeWidth={1.75}
              dot={(p: { index?: number; cx?: number; cy?: number }) =>
                p.index === last ? (
                  <circle key="last" cx={p.cx} cy={p.cy} r={3} fill="#4fd1c5" />
                ) : (
                  <g key={p.index} />
                )
              }
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="sensor-range">
        안전 범위 {spec.min !== undefined ? `${spec.min} 이상` : ""}
        {spec.min !== undefined && spec.max !== undefined ? " ~ " : ""}
        {spec.max !== undefined ? `${spec.max} 미만` : ""}
      </div>
    </div>
  );
}
