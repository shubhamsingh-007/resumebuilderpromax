import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";

import type { ResumeAiTask } from "./resume-ai";
import { IMPORT_KINDS } from "./resume-import";

type JsonSchema = { [key: string]: unknown };

interface TaskConfig {
  system: string;
  /** Strict JSON schema for structured tasks; omitted for plain-text tasks. */
  schema?: { name: string; schema: JsonSchema; unwrap?: string };
}

const stringArray = { type: "array", items: { type: "string" } };

const BULLETS_RULE = 'Return ONLY bullet lines starting with "• ".';

const TASKS: Record<ResumeAiTask, TaskConfig> = {
  jdMatch: {
    system:
      "You are an expert ATS recruiter and resume strategist. Analyze the resume against the job description objectively.",
    schema: {
      name: "jd_match",
      schema: {
        type: "object",
        properties: {
          score: { type: "integer" },
          matchedKeywords: stringArray,
          missingKeywords: stringArray,
          recommendations: stringArray,
        },
        required: ["score", "matchedKeywords", "missingKeywords", "recommendations"],
        additionalProperties: false,
      },
    },
  },
  bullets: {
    system: `You are an executive resume writer. Rewrite resume bullets using strong action verbs, quantified impact, and **bold** markdown around key metrics. ${BULLETS_RULE}`,
  },
  summaries: {
    system:
      "You are an expert resume writer. Generate 3 distinct professional summaries (Concise, Impact-Driven, Executive) based strictly on the resume. Use **bold** markdown for key metrics.",
    schema: {
      name: "summaries",
      unwrap: "variations",
      schema: {
        type: "object",
        properties: {
          variations: {
            type: "array",
            items: {
              type: "object",
              properties: { style: { type: "string" }, text: { type: "string" } },
              required: ["style", "text"],
              additionalProperties: false,
            },
          },
        },
        required: ["variations"],
        additionalProperties: false,
      },
    },
  },
  audit: {
    system: "You are a senior hiring manager conducting a candid resume audit.",
    schema: {
      name: "resume_audit",
      schema: {
        type: "object",
        properties: {
          grade: { type: "string" },
          verdict: { type: "string" },
          strengths: stringArray,
          fixes: stringArray,
        },
        required: ["grade", "verdict", "strengths", "fixes"],
        additionalProperties: false,
      },
    },
  },
  coverFull: {
    system:
      "You are a career coach. Write a tailored 3-paragraph cover letter (220-280 words) connecting the candidate’s top quantified achievements to the role.",
  },
  coverShort: {
    system:
      "You are a career coach. Write a punchy, personalized LinkedIn / recruiter outreach message (under 110 words) with a clear call to action.",
  },
  polishSummary: {
    system:
      "Tighten and elevate this professional summary for maximum impact, using **bold** around key metrics. Return ONLY the improved paragraph.",
  },
  polishBullets: {
    system: `Improve these resume bullets with strong action verbs and **bold** around key metrics. ${BULLETS_RULE}`,
  },
  importResume: {
    system:
      'You convert the plain text of a resume file into structured data. Copy the facts exactly as written; never invent, embellish or translate. Leave a field as an empty string when the resume does not state it. ' +
      'The summary/profile paragraph goes in "summary", not in sections. Keep sections in the order they appear and keep each section\'s own title. ' +
      'For kind use: experience (jobs and internships), education, skills, languages, interests, certifications, projects, courses, awards, organisations (memberships, volunteering), publications, references, declaration, or custom for anything else. ' +
      'For skills, languages and interests fill "groups" (name = the group label or the section title, items = comma-separated list) and leave "entries" empty. For every other kind fill "entries" and leave "groups" empty. ' +
      'In an entry, heading is the role, degree, certificate or project name; subheading is the employer, school or issuer. Dates are YYYY-MM, or YYYY when no month is given; set current to true and endDate to "" when the entry is ongoing. ' +
      'Write description as the entry\'s bullet points, one per line, each starting with "• "; use a plain sentence when the resume has no bullets.',
    schema: {
      name: "imported_resume",
      schema: {
        type: "object",
        properties: {
          fullName: { type: "string" },
          title: { type: "string" },
          email: { type: "string" },
          phone: { type: "string" },
          location: { type: "string" },
          linkedin: { type: "string" },
          website: { type: "string" },
          summary: { type: "string" },
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: { type: "string", enum: [...IMPORT_KINDS] },
                title: { type: "string" },
                entries: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      heading: { type: "string" },
                      subheading: { type: "string" },
                      location: { type: "string" },
                      startDate: { type: "string" },
                      endDate: { type: "string" },
                      current: { type: "boolean" },
                      description: { type: "string" },
                    },
                    required: ["heading", "subheading", "location", "startDate", "endDate", "current", "description"],
                    additionalProperties: false,
                  },
                },
                groups: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { name: { type: "string" }, items: { type: "string" } },
                    required: ["name", "items"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["kind", "title", "entries", "groups"],
              additionalProperties: false,
            },
          },
        },
        required: ["fullName", "title", "email", "phone", "location", "linkedin", "website", "summary", "sections"],
        additionalProperties: false,
      },
    },
  },
};

export interface ResumeAiResult {
  /** Plain text, or a JSON string for structured tasks. */
  text: string;
  isJson: boolean;
  error: string | null;
}

export async function runResumeAiTask(task: ResumeAiTask, prompt: string): Promise<ResumeAiResult> {
  const config = TASKS[task];
  const isJson = config.schema !== undefined;
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions: config.system,
      input: prompt,
      ...(config.schema
        ? {
            text: {
              format: {
                type: "json_schema" as const,
                name: config.schema.name,
                schema: config.schema.schema,
                strict: true,
              },
            },
          }
        : {}),
    });

    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    if (!text.trim()) return { text: "", isJson, error: "Empty response from AI model." };

    if (config.schema?.unwrap) {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      text = JSON.stringify(parsed[config.schema.unwrap] ?? []);
    }
    return { text, isJson, error: null };
  } catch (err) {
    console.error("resume AI task failed", task, err);
    let error = "The AI request failed. Please try again.";
    if (err instanceof PaymentRequiredError) {
      error = "AI usage credits have run out. Add credits to this workspace, or use your own Gemini key below.";
    } else if (err instanceof RateLimitError) {
      error = "The AI service is busy right now. Please try again in a moment.";
    } else if (!(err instanceof GatewayError) && err instanceof SyntaxError) {
      error = "The AI returned an unreadable answer. Please try again.";
    }
    return { text: "", isJson, error };
  }
}
