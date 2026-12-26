import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ATTACHMENT_BUCKET = "job-attachments";
const STORAGE_REMOVE_CHUNK_SIZE = 100;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedDb = any;

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const userId = context.userId;

    if (!process.env["SUPABASE_URL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      throw new Error(
        "Self-service account deletion is not configured on this server yet (missing SUPABASE_SERVICE_ROLE_KEY).",
      );
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const adminDb = supabaseAdmin as UntypedDb;

    // 1. Remove any uploaded job attachment files from Storage before deleting DB rows.
    const { data: attachments } = await adminDb
      .from("job_attachments")
      .select("storage_path")
      .eq("user_id", userId);

    if (Array.isArray(attachments) && attachments.length > 0) {
      const paths = attachments
        .map((row: { storage_path?: string }) => row.storage_path)
        // Only ever remove files inside this person's own storage folder.
        .filter(
          (p): p is string =>
            typeof p === "string" && p.startsWith(`${userId}/`) && !p.includes(".."),
        );

      for (let i = 0; i < paths.length; i += STORAGE_REMOVE_CHUNK_SIZE) {
        const chunk = paths.slice(i, i + STORAGE_REMOVE_CHUNK_SIZE);
        await supabaseAdmin.storage
          .from(ATTACHMENT_BUCKET)
          .remove(chunk)
          .catch(() => {});
      }
    }

    // 2. Clean up user-owned records explicitly before removing the auth user.
    const tablesToClean = ["resumes", "jobs", "job_stages", "job_url_fetch_logs", "profiles"];
    for (const table of tablesToClean) {
      const col = table === "profiles" ? "id" : "user_id";
      await adminDb
        .from(table)
        .delete()
        .eq(col, userId)
        .catch(() => {});
    }

    // 3. Delete the Supabase Auth user record (cascades remaining references).
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) {
      throw new Error(error.message || "Could not delete your account. Please try again.");
    }

    return { ok: true };
  });
