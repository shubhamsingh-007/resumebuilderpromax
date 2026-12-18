import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { RESUME_AI_MAX_PROMPT_CHARS, RESUME_AI_TASKS } from "./resume-ai";
import { runResumeAiTask } from "./resume-ai.server";

const inputSchema = z.object({
  task: z.enum(RESUME_AI_TASKS),
  prompt: z.string().min(1).max(RESUME_AI_MAX_PROMPT_CHARS),
});

// Built-in AI for the resume tools. The instructions for each tool live on the
// server; the browser only sends which tool to run and the resume text.
export const runResumeAi = createServerFn({ method: "POST" })
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data }) => runResumeAiTask(data.task, data.prompt));
