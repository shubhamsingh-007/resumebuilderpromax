import { createFileRoute } from "@tanstack/react-router";

import { DESIGN_TEMPLATES } from "@/lib/resume-templates";
import { ROLE_GUIDES } from "@/lib/seo-pages";

function buildSitemapText(origin: string): string {
  const urls = [
    `${origin}/`,
    `${origin}/templates`,
    `${origin}/jobs`,
    ...DESIGN_TEMPLATES.map((tpl) => `${origin}/templates/${tpl.id}`),
    ...ROLE_GUIDES.map((guide) => `${origin}/resume-for/${guide.slug}`),
  ];
  return `${urls.join("\n")}\n`;
}

export const Route = createFileRoute("/sitemap.txt")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const reqUrl = new URL(request.url);
        const forwardedProto = request.headers.get("x-forwarded-proto");
        const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
        const proto = forwardedProto
          ? forwardedProto.split(",")[0]!.trim()
          : reqUrl.protocol.replace(":", "");
        const origin = forwardedHost
          ? `${proto}://${forwardedHost.split(",")[0]!.trim()}`
          : reqUrl.origin;

        return new Response(buildSitemapText(origin), {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
