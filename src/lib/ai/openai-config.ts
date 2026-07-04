export function getOpenAIConfigStatus() {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    return {
      configured: false,
      message: "OPENAI_API_KEY is not configured.",
    };
  }

  return {
    configured: true,
    message: null,
  };
}

export function getOpenAIModel() {
  return process.env.AI_MODEL?.trim() || "gpt-4.1-mini";
}
