import { RoutingSuggestion, type Priority } from "@/lib/domain/schemas";
import { CATEGORY_DEPARTMENT, classifyWithRules, safetyPriority } from "./rules";

const RANK: Record<Priority, number> = { low: 0, normal: 1, high: 2, urgent: 3 };
const maxP = (a: Priority, b: Priority): Priority => (RANK[a] >= RANK[b] ? a : b);

export type RoutingDecision = {
  applied: RoutingSuggestion;
  appliedBy: "ai" | "rules" | "ai+rules";
  rules: RoutingSuggestion;
  ai: RoutingSuggestion | null;
  urgentRule: string | null;
  reasons: string[];
};

/**
 * Combine an (optional, untrusted) AI suggestion with the deterministic rules.
 * Guarantees:
 *  - Invalid AI output is ignored.
 *  - Department always matches the category map (AI can't send maintenance to concierge).
 *  - Only a safety rule can make a request urgent. AI "urgent" is capped at high.
 *  - A safety rule's floor can never be lowered by the AI.
 *  - Low-confidence AI loses to confident rules on category.
 */
export function decideRouting(message: string, aiRaw?: unknown): RoutingDecision {
  const rules = classifyWithRules(message);
  const { floor, urgentRule } = safetyPriority(message);
  const reasons: string[] = [];

  const parsed = aiRaw === undefined ? null : RoutingSuggestion.safeParse(aiRaw);
  if (parsed && !parsed.success) reasons.push("AI output failed validation; using rules");
  const ai = parsed?.success ? parsed.data : null;

  if (!ai) {
    return { applied: rules, appliedBy: "rules", rules, ai: null, urgentRule, reasons: reasons.length ? reasons : ["No AI suggestion; using rules"] };
  }

  let category = ai.category;
  let appliedBy: RoutingDecision["appliedBy"] = "ai";
  if (ai.category !== rules.category && ai.confidence < 0.6 && rules.confidence >= 0.6 && rules.category !== "other") {
    category = rules.category;
    appliedBy = "ai+rules";
    reasons.push(`Low AI confidence (${ai.confidence}); rules category "${rules.category}" used`);
  }

  const department = CATEGORY_DEPARTMENT[category];
  if (department !== ai.department) {
    reasons.push(`Department corrected ${ai.department} → ${department} to match category`);
    appliedBy = "ai+rules";
  }

  let priority: Priority = ai.priority === "urgent" && !urgentRule ? "high" : ai.priority;
  if (ai.priority === "urgent" && !urgentRule) { reasons.push("AI urgent capped at high (no safety rule matched)"); appliedBy = "ai+rules"; }
  if (floor && RANK[floor] > RANK[priority]) {
    priority = maxP(priority, floor);
    reasons.push(`Safety rule raised priority to ${floor}`);
    appliedBy = "ai+rules";
  }

  return {
    applied: { ...ai, category, department, priority },
    appliedBy, rules, ai, urgentRule, reasons,
  };
}
