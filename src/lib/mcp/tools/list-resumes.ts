import { ToolError, defineTool } from "@lovable.dev/mcp-js";

import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_resumes",
  title: "List resumes",
  description:
    "List the signed-in person's saved resumes (id, name and last update), newest first. Use get_resume to read one.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("resumes")
      .select("id, name, revision, updated_at")
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(200);
    if (error) throw new ToolError("Could not load resumes.");
    const resumes = (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      revision: row.revision,
      updated_at: row.updated_at,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(resumes) }],
      structuredContent: { resumes },
    };
  },
});
