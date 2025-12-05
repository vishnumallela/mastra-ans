import { Mastra } from "@mastra/core";
import { networkRoute } from "@mastra/ai-sdk";
import { storage } from "../storage";
import { formulationAgent, ingredientMatchingAgent } from "../agents";

export const mastra = new Mastra({
  storage,
  agents: {
    formulationAgent,
    ingredientMatchingAgent,
  },
  server: {
    apiRoutes: [
      networkRoute({
        path: "/formulation/network",
        agent: "formulationAgent",
      }),
    ],
  },
  observability: {
    default: { enabled: true },
  },
});
