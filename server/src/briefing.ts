import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { SENSORS, ruleBasedBriefing, type Briefing, type ScenarioView } from "@sba/shared";
import { appendLog } from "./log";

const MODEL = "claude-opus-5-5";

const client = new Anthropic({ timeout: 60_000 });

const BriefingSchema = z.object({
  summary: z.string(),
  ranked: z.array(
    z.object({
      alarmId: z.string(),
      rank: z.number(),
      level: z.enum(["즉시 대응", "주의", "관찰"]),
      reason: z.string(),
      action: z.string(),
      confidence: z.enum(["높음", "보통", "낮음"]),
      uncertainty: z.string().nullable(),
    }),
  ),
  groupedRisks: z.array(
    z.object({
      zoneId: z.string(),
      alarmIds: z.array(z.string()),
      note: z.string(),
    }),
  ),
});

type AiBriefing = z.infer<typeof BriefingSchema>;

// 시스템 프롬프트는 요청마다 바뀌지 않게 고정해 둔다.
const SYSTEM_PROMPT = `당신은 산업 현장 안전 관제실의 보조자입니다. 관리자가 여러 경보를 동시에 받았을 때, 무엇을 먼저 봐야 하는지 정리해 주는 것이 역할입니다.

전제
- 각 센서가 안전 범위를 벗어났는지는 이미 규칙으로 판정되었습니다. 입력에 있는 경보는 모두 "범위를 벗어난 것"입니다. 범위 판정을 다시 하지 마세요.
- 당신의 답은 제안입니다. 최종 판단과 조치는 현장 관리자가 합니다.

우선순위를 정할 때
- 사람의 생명에 즉시 위협이 되는 것을 가장 먼저 둡니다. 그다음이 건강에 영향을 줄 수 있는 것, 그다음이 관찰이 필요한 것입니다.
- 기준에서 벗어난 숫자의 크기만 보지 말고, 장소(예: 밀폐공간)와 변화 속도, 같은 구역의 다른 경보를 함께 고려하세요.
- 측정값이 물리적으로 비현실적이거나 직전 값에서 갑자기 바뀌었다면 센서 이상일 수 있습니다. 이때는 confidence를 낮추고 uncertainty에 이유를 적되, 실제 위험일 가능성을 배제하지 말고 확인 행동을 권하세요.
- 같은 구역에 여러 경보가 함께 있으면 groupedRisks에 묶어서 복합 위험으로 설명하세요. 없으면 빈 배열로 둡니다.

작성 방식
- 입력의 모든 alarmId를 ranked에 정확히 한 번씩 넣고, 입력에 없는 alarmId는 만들지 마세요. rank는 1부터 차례로 매깁니다.
- summary, reason, action은 각각 한국어 한 문장으로, 관제 화면에서 바로 읽을 수 있게 짧게 씁니다.
- action은 현장에서 바로 할 수 있는 일반적인 안전 조치 수준으로 씁니다. 확실하지 않은 법규, 수치, 기관명은 쓰지 마세요.
- uncertainty는 확신이 낮은 이유가 있을 때만 쓰고, 없으면 null로 둡니다.`;

function buildInput(view: ScenarioView): string {
  const zoneIds = new Set(view.alarms.map((a) => a.zoneId));
  const zones = view.zones
    .filter((z) => zoneIds.has(z.id))
    .map((zone) => ({
      zoneId: zone.id,
      name: zone.name,
      description: zone.description,
      sensors: view.readings
        .filter((r) => r.zoneId === zone.id)
        .map((r) => {
          const spec = SENSORS[r.sensor];
          const alarm = view.alarms.find((a) => a.zoneId === r.zoneId && a.sensor === r.sensor);
          return {
            alarmId: alarm?.id ?? null,
            sensor: spec.label,
            unit: spec.unit,
            safeRange: { min: spec.min ?? null, max: spec.max ?? null },
            outOfRange: r.isAlarm,
            last6Minutes: r.series.slice(-6),
          };
        }),
    }));

  return [
    "지금 동시에 울린 경보입니다. 경보가 있는 구역의 센서 전체(정상 센서 포함)와 최근 6분 값(1분 간격, 마지막이 현재 값)을 함께 보냅니다.",
    "",
    JSON.stringify({ alarmCount: view.alarms.length, zones }, null, 2),
  ].join("\n");
}

/** AI 응답이 입력 경보와 정확히 맞는지 확인한다. 문제가 있으면 이유를 돌려준다 */
function validate(ai: AiBriefing, view: ScenarioView): string | null {
  const expected = new Set(view.alarms.map((a) => a.id));
  const ids = ai.ranked.map((r) => r.alarmId);

  const unknown = ids.filter((id) => !expected.has(id));
  if (unknown.length > 0) return `입력에 없는 경보 ID: ${unknown.join(", ")}`;

  const missing = [...expected].filter((id) => !ids.includes(id));
  if (missing.length > 0) return `빠진 경보 ID: ${missing.join(", ")}`;

  if (new Set(ids).size !== ids.length) return "같은 경보 ID가 두 번 이상 나옴";

  const ranks = ai.ranked.map((r) => r.rank).sort((a, b) => a - b);
  if (ranks.some((rank, i) => rank !== i + 1)) return `순위가 1부터 차례로 매겨지지 않음: ${ranks.join(", ")}`;

  return null;
}

function toBriefing(ai: AiBriefing): Briefing {
  return {
    source: "ai",
    summary: ai.summary,
    ranked: [...ai.ranked]
      .sort((a, b) => a.rank - b.rank)
      .map(({ uncertainty, ...rest }) => (uncertainty ? { ...rest, uncertainty } : rest)),
    groupedRisks: ai.groupedRisks,
  };
}

export async function aiBriefing(view: ScenarioView): Promise<Briefing> {
  if (view.alarms.length === 0) return ruleBasedBriefing(view.alarms);

  const input = buildInput(view);
  const startedAt = Date.now();
  const logBase = { scenarioId: view.scenario.id, requestedModel: MODEL, input };

  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(BriefingSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: input }],
    });

    const latencyMs = Date.now() - startedAt;
    const meta = {
      ...logBase,
      servedModel: response.model,
      stopReason: response.stop_reason,
      usage: response.usage,
      latencyMs,
    };

    if (response.stop_reason === "refusal") {
      appendLog({ ...meta, outcome: "refusal", stopDetails: response.stop_details });
      return ruleBasedBriefing(view.alarms, "AI가 응답을 거절해 기본 정렬을 표시합니다.");
    }

    const parsed = response.parsed_output;
    if (!parsed) {
      appendLog({ ...meta, outcome: "parse_failed" });
      return ruleBasedBriefing(view.alarms, "AI 응답을 읽지 못해 기본 정렬을 표시합니다.");
    }

    const problem = validate(parsed, view);
    if (problem) {
      appendLog({ ...meta, outcome: "validation_failed", problem, output: parsed });
      return ruleBasedBriefing(view.alarms, `AI 응답 검증 실패(${problem})로 기본 정렬을 표시합니다.`);
    }

    appendLog({ ...meta, outcome: "ok", output: parsed });
    return toBriefing(parsed);
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    let reason = "알 수 없는 오류";
    if (error instanceof Anthropic.AuthenticationError) reason = "API 키 인증 실패";
    else if (error instanceof Anthropic.RateLimitError) reason = "요청 한도 초과";
    else if (error instanceof Anthropic.APIConnectionTimeoutError) reason = "응답 시간 초과";
    else if (error instanceof Anthropic.APIConnectionError) reason = "API 연결 실패";
    else if (error instanceof Anthropic.APIError) reason = `API 오류 ${error.status}`;

    appendLog({ ...logBase, outcome: "error", reason, error: String(error), latencyMs });
    return ruleBasedBriefing(view.alarms, `AI 브리핑을 받지 못해(${reason}) 기본 정렬을 표시합니다.`);
  }
}
