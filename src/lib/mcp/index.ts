import { auth, defineMcp } from "@lovable.dev/mcp-js";

import getJobTool from "./tools/get-job";
import getResumeTool from "./tools/get-resume";
import listJobsTool from "./tools/list-jobs";
import listResumesTool from "./tools/list-resumes";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "resume-builder",
  title: "Resume Builder",
  version: "0.1.0",
  instructions:
    "Read-only access to the signed-in person's own saved resumes and Job Tracker board. Use list_resumes and get_resume for resume content, and list_jobs and get_job for tracked job applications.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listResumesTool, getResumeTool, listJobsTool, getJobTool],
});
