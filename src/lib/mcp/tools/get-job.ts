import { ToolError, defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_job",
  title: "Get tracked job",
  description:
    "Read one job from the signed-in person's Job Tracker by its id from list_jobs: description, notes, contacts, interview rounds and offer details.",
  inputSchema: {
    id: z.string().uuid().describe("Job id, as returned by list_jobs."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const supabase = supabaseForUser(ctx);
    const { data: job, error } = await supabase
      .from("jobs")
      .select(
        "id, title, company, location, work_mode, job_type, priority, stage_id, source_url, source_name, date_posted, date_applied, next_follow_up_at, archived_at, description, notes, updated_at",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new ToolError("Could not load the job.");
    if (!job) throw new ToolError("No job with that id in this account.");

    const [stage, contacts, rounds, offer] = await Promise.all([
      supabase.from("job_stages").select("name").eq("id", job.stage_id).maybeSingle(),
      supabase
        .from("job_contacts")
        .select("name, role, email, phone, linkedin_url, notes, last_contacted_at")
        .eq("job_id", id)
        .order("created_at")
        .limit(100),
      supabase
        .from("job_interview_rounds")
        .select(
          "round_type, scheduled_at, interviewer, format_or_link, prep_notes, questions_asked, outcome, follow_up_notes",
        )
        .eq("job_id", id)
        .order("position")
        .limit(100),
      supabase
        .from("job_offers")
        .select(
          "posted_salary_min, posted_salary_max, expected_salary, offered_base, offered_bonus, offered_equity, offered_benefits, currency, response_deadline, negotiation_notes",
        )
        .eq("job_id", id)
        .limit(1)
        .maybeSingle(),
    ]);
    if (stage.error || contacts.error || rounds.error || offer.error)
      throw new ToolError("Could not load the job's details.");

    const result = {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      work_mode: job.work_mode,
      job_type: job.job_type,
      priority: job.priority,
      stage: stage.data?.name ?? "",
      source_url: job.source_url,
      source_name: job.source_name,
      date_posted: job.date_posted,
      date_applied: job.date_applied,
      next_follow_up_at: job.next_follow_up_at,
      archived: job.archived_at !== null,
      description: job.description,
      notes: job.notes,
      updated_at: job.updated_at,
      contacts: (contacts.data ?? []).map((c) => ({ ...c })),
      interview_rounds: (rounds.data ?? []).map((r) => ({ ...r })),
      offer: offer.data ? { ...offer.data } : null,
    };
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: { job: result },
    };
  },
});
