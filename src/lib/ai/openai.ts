import "server-only";

import OpenAI from "openai";
import { getOpenAIConfigStatus, getOpenAIModel } from "./openai-config";

type OpenAIGlobal = typeof globalThis & {
  collectionDisplayOpenAI?: OpenAI;
};

export { getOpenAIConfigStatus, getOpenAIModel };

export function getOpenAIClient() {
  const status = getOpenAIConfigStatus();
  if (!status.configured) {
    throw new Error(status.message ?? "OPENAI_API_KEY is not configured.");
  }

  const globalForOpenAI = globalThis as OpenAIGlobal;
  if (!globalForOpenAI.collectionDisplayOpenAI) {
    globalForOpenAI.collectionDisplayOpenAI = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  return globalForOpenAI.collectionDisplayOpenAI;
}
