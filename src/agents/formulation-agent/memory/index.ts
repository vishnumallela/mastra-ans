import { Memory } from "@mastra/memory";
import { storage, vectorStore } from "../../../storage";

export const formulationAgentMemory = new Memory({
  storage,
  vector: vectorStore,
  embedder: "openai/text-embedding-3-small",
  options: {
    lastMessages: 20,
    workingMemory: {
      enabled: true,
      scope: "thread",
    },
    semanticRecall: {
      topK: 5,
      messageRange: 2,
      scope: "thread",
    },
  },
});
