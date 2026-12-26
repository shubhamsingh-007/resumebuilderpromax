import { ToolError, defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_jobs",
  title: "List tracked jobs",
  description:
    "List the jobs on the signed-in person's Job Tracker board with their stage, company, priority and key dates. Use get_job for the description, notes, contacts, interviews and offer.",
  inputSchema: {
    include_archived: z
      .boolean()
      .optional()
      .describe("Also include archived jobs. Defaults to false."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ include_archived }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("jobs")
      .select(
        "id, title, company, location, work_mode, job_type, priority, stage_id, date_applied, next_follow_up_at, archived_at, updated_at",
      )
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(500);
    if (!include_archived) query = query.is("archived_at", null);
    const [jobsResult, stagesResult] = await Promise.all([
      query,
      supabase.from("job_stages").select("id, name, position").order("position").limit(200),
    ]);
    if (jobsResult.error || stagesResult.error) throw new ToolError("Could not load jobs.");
    const stageNames = new Map((stagesResult.data ?? []).map((s) => [s.id, s.name]));
    const stages = (stagesResult.data ?? []).map((s) => ({ id: s.id, name: s.name }));
    const jobs = (jobsResult.data ?? []).map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      work_mode: job.work_mode,
      job_type: job.job_type,
      priority: job.priority,
      stage: stageNames.get(job.stage_id) ?? "",
      date_applied: job.date_applied,
      next_follow_up_at: job.next_follow_up_at,
      archived: job.archived_at !== null,
      updated_at: job.updated_at,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify({ stages, jobs }) }],
      structuredContent: { stages, jobs },
    };
  },
});
