import "server-only";

import { zodTextFormat } from "openai/helpers/zod";
import { getOpenAIClient, getOpenAIModel } from "./openai";
import {
  aiRecognitionResultSchema,
  normalizeRecognitionResult,
  type AiRecognitionResult,
} from "./schemas";

export type IdentifyItemInput = {
  imageUrl: string;
  categoryName?: string | null;
  userHint?: string | null;
};

export type IdentifyItemOutput = AiRecognitionResult & {
  model: string;
  rawResponse: {
    id?: string;
    outputText?: string;
    usage?: unknown;
  };
};

function buildPrompt(input: IdentifyItemInput) {
  return [
    "Describe the collectible item visible in this photo for matching against the user's existing database.",
    "Return only cautious candidates. Do not browse the web, do not invent official product data, and do not suggest creating a new item.",
    "Focus on visible identity signals useful for duplicate checking: name, character, brand, series, model number, year, short description, useful tags, and confidence.",
    input.categoryName ? `Known collection category: ${input.categoryName}.` : "",
    input.userHint ? `User hint: ${input.userHint}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function identifyItemFromImage(input: IdentifyItemInput): Promise<IdentifyItemOutput> {
  const client = getOpenAIClient();
  const model = getOpenAIModel();

  const response = await client.responses.parse({
    model,
    instructions:
      "You help check whether a private collection already contains the photographed item. You only identify visible matching signals. Results are suggestions for database comparison, not new item creation.",
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text: buildPrompt(input) },
          { type: "input_image", image_url: input.imageUrl, detail: "high" },
        ],
      },
    ],
    text: {
      format: zodTextFormat(aiRecognitionResultSchema, "collection_item_identification"),
    },
  });

  const parsed = response.output_parsed ?? aiRecognitionResultSchema.parse(JSON.parse(response.output_text));
  const normalized = normalizeRecognitionResult(parsed);

  return {
    ...normalized,
    model,
    rawResponse: {
      id: response.id,
      outputText: response.output_text,
      usage: response.usage,
    },
  };
}
