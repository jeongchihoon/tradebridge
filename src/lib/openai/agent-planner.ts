import "server-only";
import OpenAI from "openai";
import type { AgentPlanner } from "@/lib/providers/types";
import { env } from "@/config/env";
import { AGENT_SYSTEM_PROMPT, AGENT_TOOLS, rulePlan, worldBrief, type AgentToolName, type RawProposal } from "@/features/agent/plan";

const TOOL_NAMES = new Set<string>(AGENT_TOOLS.map((t) => t.name));

/**
 * LIVE post-meeting agent via the OpenAI Responses API with function tools.
 * The model only *proposes* tool calls; nothing runs here. The service validates every argument
 * against real files/products and runs internal steps or waits for the exporter's OK.
 * Falls back to the rule planner if the call fails, so a meeting always gets follow-ups.
 */
export function createOpenAIAgentPlanner(): AgentPlanner {
  const client = new OpenAI({ apiKey: env.openaiApiKey });
  return {
    name: "OPENAI",
    async plan(world) {
      try {
        const res = await client.responses.create({
          model: env.agentModel,
          input: [
            { role: "system", content: AGENT_SYSTEM_PROMPT },
            { role: "user", content: worldBrief(world).slice(0, 60_000) },
          ],
          tools: AGENT_TOOLS as unknown as OpenAI.Responses.Tool[],
          tool_choice: "auto",
          parallel_tool_calls: true,
        });
        const calls: RawProposal[] = [];
        for (const item of res.output) {
          if (item.type !== "function_call" || !TOOL_NAMES.has(item.name)) continue;
          try { calls.push({ tool: item.name as AgentToolName, args: JSON.parse(item.arguments) as Record<string, unknown> }); } catch { /* skip malformed */ }
        }
        return calls;
      } catch {
        return rulePlan(world);
      }
    },
  };
}
