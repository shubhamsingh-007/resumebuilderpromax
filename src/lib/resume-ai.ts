// Client-safe list of the AI tools the resume studio offers.
export const RESUME_AI_TASKS = [
  "jdMatch",
  "bullets",
  "summaries",
  "audit",
  "coverFull",
  "coverShort",
  "polishSummary",
  "polishBullets",
  "importResume",
] as const;

export type ResumeAiTask = (typeof RESUME_AI_TASKS)[number];

/** Upper bound on the text a visitor can send to the built-in AI in one request. */
export const RESUME_AI_MAX_PROMPT_CHARS = 40_000;
