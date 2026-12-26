import { ToolError, defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_resume",
  title: "Get resume",
  description:
    "Read the full content of one of the signed-in person's saved resumes by its id from list_resumes.",
  inputSchema: {
    id: z.string().min(1).max(200).describe("Resume id, as returned by list_resumes."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("resumes")
      .select("id, name, revision, updated_at, data")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new ToolError("Could not load the resume.");
    if (!data) throw new ToolError("No resume with that id in this account.");
    const resume = {
      id: data.id,
      name: data.name,
      revision: data.revision,
      updated_at: data.updated_at,
      data: data.data,
    };
    return {
      content: [{ type: "text", text: JSON.stringify(resume) }],
      structuredContent: { resume },
    };
  },
});
