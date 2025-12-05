import { openai } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { formulationAgentMemory } from "./memory";
import {
  formulationAgentDescription,
  formulationAgentInstructions,
} from "./prompts";
import { ingredientMatchingAgent } from "./sub-agents";
import { product_costing_workflow } from "./workflows/product-costing";

export const formulationAgent = new Agent({
  name: "formulation-agent",
  description: formulationAgentDescription,
  instructions: formulationAgentInstructions,
  model: openai("gpt-4o-mini"),
  agents: {
    ingredientMatchingAgent,
  },
  workflows: {
    productCostingWorkflow: product_costing_workflow,
  },
  memory: formulationAgentMemory,
});

export { ingredientMatchingAgent } from "./sub-agents";

