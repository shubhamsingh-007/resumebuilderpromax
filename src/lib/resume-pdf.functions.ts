import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { RenderPdfResult } from "./resume-pdf.server";

const renderPdfSchema = z.object({
  html: z.string().min(20).max(2_500_000),
  paperSize: z.enum(["A4", "Letter"]).default("A4"),
  fileName: z.string().trim().min(1).max(160).default("Resume.pdf"),
});

export const renderResumePdf = createServerFn({ method: "POST" })
  .inputValidator((d) => renderPdfSchema.parse(d))
  .handler(async ({ data }): Promise<RenderPdfResult> => {
    const { renderResumePdfServer } = await import("./resume-pdf.server");
    return renderResumePdfServer(data);
  });
