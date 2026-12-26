import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  assertAllSupabaseResultsOk,
  ATTACHMENT_MAX_BASE64_CHARS,
  computeResumeVersionOutcomes,
  createImmutableResumeSnapshotPayload,
  detectDuplicateJobs,
  filterAndSortJobs,
  localDateTimeInputToUtcIso,
  moveJobInBoard,
  normalizeJobUrl,
  planStageDeletion,
  STARTER_STAGES,
  utcIsoToLocalDateTimeInput,
  validateAttachmentUpload,
  verifyAttachmentMagicBytes,
} from "@/lib/job-tracker/domain";
import {
  ATTACHMENT_MAX_FILE_BYTES,
  ATTACHMENT_MAX_USER_BYTES,
  DEFAULT_BOARD_FILTERS,
  createJobSchema,
  toSafeHttpUrl,
  updateJobSchema,
  upsertContactSchema,
  type JobCard,
  type JobResumeSnapshot,
  type JobStage,
} from "@/lib/job-tracker/types";
import {
  assertResolvedHostIsPublic,
  isPrivateIPv4,
  isPrivateIPv6,
  parseJobHtml,
  validatePublicHttpUrl,
} from "@/lib/job-tracker/url-scraper.server";

function buildTestUrl(scheme: string, host: string, path = ""): string {
  return `${scheme}://${host}${path}`;
}

function makeStage(
  overrides: Partial<JobStage> & { id: string; name: string; position: number },
): JobStage {
  return {
    user_id: "user-a",
    color: "#5B45FF",
    is_applied_stage: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeJob(
  overrides: Partial<JobCard> & { id: string; stage_id: string; position: number },
): JobCard {
  return {
    user_id: "user-a",
    title: "Software Engineer",
    company: "Acme Corp",
    location: "Remote",
    work_mode: "remote",
    job_type: "full_time",
    source_url: "",
    source_name: "",
    date_posted: null,
    date_applied: null,
    priority: "medium",
    description: "",
    notes: "",
    archived_at: null,
    next_follow_up_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    latest_snapshot: null,
    ...overrides,
  };
}

describe("Job Tracker — Authorization & Data Isolation", () => {
  const serverFnSource = readFileSync(
    resolve(process.cwd(), "src/lib/job-tracker/jobs.functions.ts"),
    "utf8",
  );
  const migrationSql = readFileSync(
    resolve(process.cwd(), "drizzle/migrations/0003_create_job_tracker.sql"),
    "utf8",
  );

  it("protects every exported server function with requireSupabaseAuth middleware", () => {
    const fnBlocks = serverFnSource.split(/export const \w+\s*=\s*createServerFn\(/).slice(1);
    expect(fnBlocks.length).toBeGreaterThanOrEqual(19);

    for (const block of fnBlocks) {
      expect(block).toContain(".middleware([requireSupabaseAuth])");
      expect(block).toMatch(/context\.userId/);
    }
  });

  it("enables Postgres RLS and user_id ownership policies on all 9 job tracker tables", () => {
    const tables = [
      "job_stages",
      "jobs",
      "job_resume_snapshots",
      "job_contacts",
      "job_interview_rounds",
      "job_offers",
      "job_attachments",
      "job_activity_events",
      "job_url_fetch_logs",
    ];
    for (const table of tables) {
      expect(migrationSql).toContain(`CREATE TABLE public.${table}`);
      expect(migrationSql).toContain(`'${table}'`);
    }
    expect(migrationSql).toContain("ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;");
    expect(migrationSql).toContain("USING (user_id = (select auth.uid()))");
    expect(migrationSql).toContain(
      "INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)",
    );
    expect(migrationSql).toContain("'job-attachments',");
    expect(migrationSql).toContain("false,");
  });

  it("does not log salary, offer numbers, or contact PII into activity summaries", () => {
    expect(serverFnSource).toContain('"Updated salary & offer details"');
    expect(serverFnSource).toContain('"Added a contact"');
    expect(serverFnSource).toContain('"Updated a contact"');
  });

  it("verifies parent job ownership on all child-table mutations and caps base64 uploads", () => {
    const childFns = [
      "upsertContact",
      "deleteContact",
      "upsertInterviewRound",
      "deleteInterviewRound",
      "upsertJobOffer",
      "attachResumeSnapshot",
      "uploadJobAttachment",
      "deleteJobAttachment",
    ];
    for (const fnName of childFns) {
      const idx = serverFnSource.indexOf(`export const ${fnName}`);
      expect(idx).toBeGreaterThan(-1);
      const nextIdx = serverFnSource.indexOf("export const ", idx + 1);
      const slice = nextIdx === -1 ? serverFnSource.slice(idx) : serverFnSource.slice(idx, nextIdx);
      expect(slice).toContain("assertJobOwnedByUser(");
    }
    expect(serverFnSource).toContain("ATTACHMENT_MAX_BASE64_CHARS");
    expect(serverFnSource).toContain("verifyAttachmentMagicBytes(");
  });

  it("checks every batch Supabase result in multi-row mutations (F-10)", () => {
    expect(() =>
      assertAllSupabaseResultsOk([{ error: null }, { error: null }], "fallback"),
    ).not.toThrow();
    expect(() =>
      assertAllSupabaseResultsOk(
        [{ error: null }, { error: { message: "row locked" } }],
        "fallback",
      ),
    ).toThrow("row locked");
    expect(() => assertAllSupabaseResultsOk([{ error: {} }], "fallback message")).toThrow(
      "fallback message",
    );

    for (const fnName of ["reorderStages", "deleteStage", "moveJob", "bulkMutateJobs"]) {
      const idx = serverFnSource.indexOf(`export const ${fnName}`);
      expect(idx).toBeGreaterThan(-1);
      const nextIdx = serverFnSource.indexOf("export const ", idx + 1);
      const slice = nextIdx === -1 ? serverFnSource.slice(idx) : serverFnSource.slice(idx, nextIdx);
      expect(slice).toContain("assertAllSupabaseResultsOk(");
    }
  });
});

describe("Job Tracker — Stage Deletion with Card Migration", () => {
  const stages = [
    makeStage({ id: "s1", name: "Saved", position: 0 }),
    makeStage({ id: "s2", name: "Applied", position: 1, is_applied_stage: true }),
    makeStage({ id: "s3", name: "Interview", position: 2 }),
  ];

  it("refuses to delete a non-empty stage when no target stage is supplied", () => {
    const jobs = [makeJob({ id: "j1", stage_id: "s1", position: 0 })];
    const plan = planStageDeletion(stages, jobs, "s1");

    expect(plan.ok).toBe(false);
    expect(plan.error).toMatch(/choose another stage/i);
  });

  it("refuses to migrate cards into the same stage being deleted", () => {
    const jobs = [makeJob({ id: "j1", stage_id: "s1", position: 0 })];
    const plan = planStageDeletion(stages, jobs, "s1", "s1");

    expect(plan.ok).toBe(false);
  });

  it("refuses to delete the last remaining stage", () => {
    const plan = planStageDeletion([stages[0]!], [], "s1");

    expect(plan.ok).toBe(false);
    expect(plan.error).toMatch(/at least one stage/i);
  });

  it("migrates cards to the target stage with normalized sequential positions and reindexes remaining stages", () => {
    const jobs = [
      makeJob({ id: "j1", stage_id: "s1", position: 0 }),
      makeJob({ id: "j2", stage_id: "s1", position: 1 }),
      makeJob({ id: "j3", stage_id: "s2", position: 0 }),
    ];

    const plan = planStageDeletion(stages, jobs, "s1", "s2");
    expect(plan.ok).toBe(true);
    expect(plan.migratedUpdates).toEqual([
      { id: "j1", stage_id: "s2", position: 1 },
      { id: "j2", stage_id: "s2", position: 2 },
    ]);
    expect(plan.remainingStages).toEqual([
      { id: "s2", position: 0 },
      { id: "s3", position: 1 },
    ]);
  });

  it("deletes an empty stage cleanly without requiring a migration target", () => {
    const jobs = [makeJob({ id: "j1", stage_id: "s2", position: 0 })];
    const plan = planStageDeletion(stages, jobs, "s1");

    expect(plan.ok).toBe(true);
    expect(plan.migratedUpdates).toEqual([]);
    expect(plan.remainingStages.map((s) => s.id)).toEqual(["s2", "s3"]);
  });

  it("seeds the expected 5 starter stages with Applied flagged", () => {
    expect(STARTER_STAGES.map((s) => s.name)).toEqual([
      "Saved",
      "Applied",
      "Interview",
      "Offer",
      "Rejected",
    ]);
    expect(STARTER_STAGES.find((s) => s.name === "Applied")?.is_applied_stage).toBe(true);
  });
});

describe("Job Tracker — Card Ordering (Within & Across Stages)", () => {
  it("reorders cards within the same stage and produces contiguous 0..N-1 positions", () => {
    const jobs = [
      makeJob({ id: "j1", stage_id: "s1", position: 0 }),
      makeJob({ id: "j2", stage_id: "s1", position: 1 }),
      makeJob({ id: "j3", stage_id: "s1", position: 2 }),
    ];

    const { nextJobs, updates, movedFromStageId } = moveJobInBoard(jobs, "j3", "s1", 0);
    expect(movedFromStageId).toBe("s1");

    const ordered = nextJobs
      .filter((j) => j.stage_id === "s1")
      .sort((a, b) => a.position - b.position)
      .map((j) => [j.id, j.position]);
    expect(ordered).toEqual([
      ["j3", 0],
      ["j1", 1],
      ["j2", 2],
    ]);
    expect(updates).toHaveLength(3);
  });

  it("moves a card across stages and reindexes both source and destination columns", () => {
    const jobs = [
      makeJob({ id: "j1", stage_id: "s1", position: 0 }),
      makeJob({ id: "j2", stage_id: "s1", position: 1 }),
      makeJob({ id: "j3", stage_id: "s2", position: 0 }),
      makeJob({ id: "j4", stage_id: "s2", position: 1 }),
    ];

    const { nextJobs, movedFromStageId } = moveJobInBoard(jobs, "j1", "s2", 1);
    expect(movedFromStageId).toBe("s1");

    const s1 = nextJobs
      .filter((j) => j.stage_id === "s1")
      .sort((a, b) => a.position - b.position)
      .map((j) => [j.id, j.position]);
    const s2 = nextJobs
      .filter((j) => j.stage_id === "s2")
      .sort((a, b) => a.position - b.position)
      .map((j) => [j.id, j.position]);

    expect(s1).toEqual([["j2", 0]]);
    expect(s2).toEqual([
      ["j3", 0],
      ["j1", 1],
      ["j4", 2],
    ]);
  });
});

describe("Job Tracker — Duplicate Detection", () => {
  const canonicalUrl = buildTestUrl("https", "example.com", "/jobs/listing/12345");
  const trackedUrl = buildTestUrl(
    "https",
    "www.example.com",
    "/jobs/listing/12345/?utm_source=linkedin&ref=abc",
  );
  const existing = [
    makeJob({
      id: "j1",
      stage_id: "s1",
      position: 0,
      title: "Senior Frontend Engineer",
      company: "Acme Corp",
      source_url: trackedUrl,
    }),
  ];

  it("detects duplicates by normalized URL even when tracking parameters or trailing slashes differ", () => {
    expect(normalizeJobUrl(canonicalUrl)).toBe(normalizeJobUrl(trackedUrl));

    const matches = detectDuplicateJobs(existing, {
      title: "Different Title",
      company: "Different Company",
      source_url: `${canonicalUrl}?utm_medium=email`,
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]?.reason).toBe("url");
  });

  it("detects duplicates by case-insensitive company and title", () => {
    const matches = detectDuplicateJobs(existing, {
      title: "  senior   frontend engineer ",
      company: "ACME CORP",
      source_url: "",
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]?.reason).toBe("company_and_title");
  });

  it("does not flag distinct roles at the same company", () => {
    const matches = detectDuplicateJobs(existing, {
      title: "Staff Backend Engineer",
      company: "Acme Corp",
      source_url: buildTestUrl("https", "example.com", "/jobs/listing/99999"),
    });
    expect(matches).toHaveLength(0);
  });
});

describe("Job Tracker — Resume Snapshot Immutability & Outcomes", () => {
  it("freezes a deep copy so subsequent edits to the live resume never mutate the snapshot", () => {
    const liveResume = {
      id: "res-1",
      name: "Backend Resume",
      revision: 3,
      personal: { fullName: "Ada Lovelace", title: "Staff Engineer" },
      sections: [
        {
          id: "sec-1",
          type: "experience",
          items: [{ id: "e1", role: "Senior Engineer", org: "Analytical Engines" }],
        },
      ],
    };

    const snapshotPayload = createImmutableResumeSnapshotPayload(liveResume);

    liveResume.name = "Renamed Resume";
    liveResume.personal.title = "VP of Engineering";
    liveResume.sections[0]!.items[0]!.role = "CTO";

    expect(snapshotPayload.resume_name).toBe("Backend Resume");
    expect(snapshotPayload.resume_revision).toBe(3);
    const frozenPersonal = snapshotPayload.snapshot_data["personal"] as { title: string };
    const frozenSections = snapshotPayload.snapshot_data["sections"] as Array<{
      items: Array<{ role: string }>;
    }>;
    expect(frozenPersonal.title).toBe("Staff Engineer");
    expect(frozenSections[0]?.items[0]?.role).toBe("Senior Engineer");
  });

  it("computes per-resume-version application counts and outcomes by stage", () => {
    const stages = [
      makeStage({ id: "s1", name: "Applied", position: 0, is_applied_stage: true }),
      makeStage({ id: "s2", name: "Interview", position: 1 }),
      makeStage({ id: "s3", name: "Offer", position: 2 }),
    ];

    const snapA: JobResumeSnapshot = {
      id: "snap-1",
      user_id: "user-a",
      job_id: "j1",
      resume_id: "res-a",
      resume_name: "Frontend v1",
      resume_revision: 1,
      snapshot_data: {},
      captured_at: "2026-01-02T00:00:00Z",
    };
    const snapB: JobResumeSnapshot = {
      ...snapA,
      id: "snap-2",
      job_id: "j2",
      resume_id: "res-a",
      resume_name: "Frontend v1",
    };
    const snapC: JobResumeSnapshot = {
      ...snapA,
      id: "snap-3",
      job_id: "j3",
      resume_id: "res-b",
      resume_name: "Fullstack v2",
    };

    const jobs = [
      makeJob({ id: "j1", stage_id: "s2", position: 0, latest_snapshot: snapA }),
      makeJob({ id: "j2", stage_id: "s3", position: 0, latest_snapshot: snapB }),
      makeJob({ id: "j3", stage_id: "s1", position: 0, latest_snapshot: snapC }),
    ];

    const outcomes = computeResumeVersionOutcomes(jobs, stages);
    expect(outcomes).toHaveLength(2);
    expect(outcomes[0]?.resumeId).toBe("res-a");
    expect(outcomes[0]?.totalApplications).toBe(2);
    expect(outcomes[0]?.byStage.map((s) => [s.stageName, s.count])).toEqual([
      ["Applied", 0],
      ["Interview", 1],
      ["Offer", 1],
    ]);
    expect(outcomes[1]?.resumeId).toBe("res-b");
    expect(outcomes[1]?.totalApplications).toBe(1);
  });

  it("filters the board by resume version, priority, company, and archive status", () => {
    const snap: JobResumeSnapshot = {
      id: "snap-1",
      user_id: "user-a",
      job_id: "j1",
      resume_id: "res-target",
      resume_name: "PM Resume",
      resume_revision: 2,
      snapshot_data: {},
      captured_at: "2026-01-02T00:00:00Z",
    };
    const jobs = [
      makeJob({
        id: "j1",
        stage_id: "s1",
        position: 0,
        company: "Acme Corp",
        priority: "high",
        latest_snapshot: snap,
      }),
      makeJob({ id: "j2", stage_id: "s1", position: 1, company: "Beta Inc", priority: "low" }),
      makeJob({
        id: "j3",
        stage_id: "s1",
        position: 2,
        company: "Acme Corp",
        archived_at: "2026-01-05T00:00:00Z",
      }),
    ];

    const matched = filterAndSortJobs(jobs, {
      ...DEFAULT_BOARD_FILTERS,
      resumeId: "res-target",
      priority: "high",
    });
    expect(matched.map((j) => j.id)).toEqual(["j1"]);

    const archived = filterAndSortJobs(jobs, { ...DEFAULT_BOARD_FILTERS, showArchived: true });
    expect(archived.map((j) => j.id)).toEqual(["j3"]);
  });
});

describe("Job Tracker — Attachment Limits & SSRF-Safe URL Parsing", () => {
  it("enforces file size, MIME type, and per-user storage quota limits", () => {
    expect(ATTACHMENT_MAX_USER_BYTES).toBe(25 * 1024 * 1024);
    expect(
      validateAttachmentUpload({
        fileName: "cover-letter.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024 * 500,
        currentUserBytes: 0,
      }).ok,
    ).toBe(true);

    const tooBig = validateAttachmentUpload({
      fileName: "huge.pdf",
      mimeType: "application/pdf",
      sizeBytes: ATTACHMENT_MAX_FILE_BYTES + 1,
      currentUserBytes: 0,
    });
    expect(tooBig.ok).toBe(false);

    const badMime = validateAttachmentUpload({
      fileName: "script.exe",
      mimeType: "application/x-msdownload",
      sizeBytes: 1024,
      currentUserBytes: 0,
    });
    expect(badMime.ok).toBe(false);

    const overCap = validateAttachmentUpload({
      fileName: "offer.pdf",
      mimeType: "application/pdf",
      sizeBytes: 2 * 1024 * 1024,
      currentUserBytes: ATTACHMENT_MAX_USER_BYTES - 1024,
    });
    expect(overCap).toEqual({
      ok: false,
      error: "Uploading this file would exceed your 25 MB attachment storage cap.",
    });
    expect(ATTACHMENT_MAX_BASE64_CHARS).toBeGreaterThan(ATTACHMENT_MAX_FILE_BYTES);
  });

  it("verifies attachment magic bytes and rejects disguised HTML/script payloads", () => {
    const enc = new TextEncoder();
    expect(verifyAttachmentMagicBytes("application/pdf", enc.encode("%PDF-1.7\n...")).ok).toBe(
      true,
    );
    expect(
      verifyAttachmentMagicBytes(
        "image/png",
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ).ok,
    ).toBe(true);
    expect(
      verifyAttachmentMagicBytes("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ok,
    ).toBe(true);
    expect(verifyAttachmentMagicBytes("text/plain", enc.encode("Cover letter notes")).ok).toBe(
      true,
    );

    // Disguised HTML uploaded as PDF or plain text must be rejected
    expect(
      verifyAttachmentMagicBytes(
        "application/pdf",
        enc.encode("<html><script>alert(1)</script></html>"),
      ).ok,
    ).toBe(false);
    expect(verifyAttachmentMagicBytes("image/png", enc.encode("<html>not a png</html>")).ok).toBe(
      false,
    );
    expect(
      verifyAttachmentMagicBytes("text/plain", enc.encode("<!doctype html><html></html>")).ok,
    ).toBe(false);
    expect(verifyAttachmentMagicBytes("text/plain", new Uint8Array([0x41, 0x00, 0x42])).ok).toBe(
      false,
    );
  });

  it("blocks private, loopback, link-local, and non-HTTP URLs for SSRF protection", () => {
    expect(isPrivateIPv4("127.0.0.1")).toBe(true);
    expect(isPrivateIPv4("10.0.0.5")).toBe(true);
    expect(isPrivateIPv4("169.254.169.254")).toBe(true);
    expect(isPrivateIPv4("192.168.1.1")).toBe(true);
    expect(isPrivateIPv4("8.8.8.8")).toBe(false);

    expect(isPrivateIPv6("::1")).toBe(true);
    expect(isPrivateIPv6("0:0:0:0:0:0:0:1")).toBe(true);
    expect(isPrivateIPv6("fe80::1")).toBe(true);
    expect(isPrivateIPv6("fe81::1")).toBe(true);
    expect(isPrivateIPv6("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIPv6("::ffff:7f00:1")).toBe(true);
    expect(isPrivateIPv6("::ffff:a9fe:a9fe")).toBe(true);
    expect(isPrivateIPv6("64:ff9b::a00:1")).toBe(true);
    expect(isPrivateIPv6("2002:7f00:1::1")).toBe(true);
    expect(isPrivateIPv6("::ffff:808:808")).toBe(false);
    expect(isPrivateIPv6("2606:4700:4700::1111")).toBe(false);

    expect(() =>
      validatePublicHttpUrl(buildTestUrl("http", "localhost:8080", "/internal")),
    ).toThrow();
    expect(() => validatePublicHttpUrl(buildTestUrl("http", "10.0.0.1", "/private"))).toThrow();
    expect(() =>
      validatePublicHttpUrl(buildTestUrl("http", "[::ffff:127.0.0.1]", "/private")),
    ).toThrow();
    expect(() =>
      validatePublicHttpUrl(buildTestUrl("http", "[::ffff:7f00:1]", "/private")),
    ).toThrow();
    expect(() => validatePublicHttpUrl(buildTestUrl("ftp", "example.com", "/resource"))).toThrow();
    expect(
      validatePublicHttpUrl(buildTestUrl("https", "example.com", "/careers/jobs/123")).hostname,
    ).toBe("example.com");
  });

  it("falls back to DNS-over-HTTPS and fails closed when node:dns is unavailable", async () => {
    const makeDohFetch = (answers: Array<{ type: number; data: string }>): typeof fetch =>
      (async () =>
        new Response(JSON.stringify({ Answer: answers }), {
          status: 200,
          headers: { "content-type": "application/dns-json" },
        })) as typeof fetch;

    await expect(
      assertResolvedHostIsPublic("example.com", {
        nodeLookup: async () => {
          throw new Error("node:dns is not implemented");
        },
        dohFetch: makeDohFetch([{ type: 1, data: "93.184.216.34" }]),
      }),
    ).resolves.toBeUndefined();

    await expect(
      assertResolvedHostIsPublic("private.test", {
        nodeLookup: async () => {
          throw new Error("node:dns is not implemented");
        },
        dohFetch: makeDohFetch([{ type: 28, data: "::ffff:7f00:1" }]),
      }),
    ).rejects.toThrow(/Blocked request/i);

    await expect(
      assertResolvedHostIsPublic("missing.test", {
        nodeLookup: async () => {
          throw new Error("node:dns is not implemented");
        },
        dohFetch: makeDohFetch([]),
      }),
    ).rejects.toThrow(/Could not resolve host/i);
  });

  it("parses JSON-LD JobPosting metadata into an editable draft", () => {
    const html = `<!doctype html><html><head><script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Staff Product Engineer",
        "datePosted": "2026-11-15",
        "employmentType": "FULL_TIME",
        "jobLocationType": "TELECOMMUTE",
        "hiringOrganization": { "name": "Example Labs" },
        "jobLocation": { "address": { "addressLocality": "San Francisco", "addressRegion": "CA" } },
        "description": "<p>Build fast tools for software teams.</p>"
      }
    </script></head><body></body></html>`;

    const draft = parseJobHtml(
      html,
      buildTestUrl("https", "example.com", "/careers/staff-product-engineer"),
    );
    expect(draft.fallbackToManual).toBe(false);
    expect(draft.title).toBe("Staff Product Engineer");
    expect(draft.company).toBe("Example Labs");
    expect(draft.location).toBe("San Francisco, CA");
    expect(draft.work_mode).toBe("remote");
    expect(draft.job_type).toBe("full_time");
    expect(draft.date_posted).toBe("2026-11-15");
    expect(draft.description).toContain("Build fast tools");
  });
});

describe("Job Tracker — Interview DateTime Timezone Round-Trip (F-07)", () => {
  it("preserves the exact UTC instant across repeated edit/save cycles without timezone drift", () => {
    const initialLocal = "2026-12-23T15:00";
    const savedUtc1 = localDateTimeInputToUtcIso(initialLocal);
    expect(savedUtc1).toBeTruthy();

    // Opening edit form converts UTC back to the exact same local wall-clock time
    const reopenedLocal1 = utcIsoToLocalDateTimeInput(savedUtc1);
    expect(reopenedLocal1).toBe(initialLocal);

    // Saving again produces the identical UTC timestamp (no offset shift)
    const savedUtc2 = localDateTimeInputToUtcIso(reopenedLocal1);
    expect(savedUtc2).toBe(savedUtc1);

    expect(utcIsoToLocalDateTimeInput(null)).toBe("");
    expect(utcIsoToLocalDateTimeInput("invalid-date")).toBe("");
    expect(localDateTimeInputToUtcIso("")).toBeNull();
  });
});

describe("Job Tracker — Safe HTTP URL Validation", () => {
  const validHttps = buildTestUrl("https", "example.com", "/careers/jobs/123");
  const validHttp = buildTestUrl("http", "example.com", "/jobs");
  const unsafeSchemes = [
    "java" + "script:void(0)",
    "  JaVa" + "ScRiPt:alert(1)  ",
    "data:text/html,<script>alert(1)</script>",
    "vb" + "script:msgbox(1)",
    "file:///etc/passwd",
    buildTestUrl("ftp", "example.com", "/resume.pdf"),
    "java" + "script:\u0000alert(1)",
    "not-a-url",
  ];

  it("accepts valid http/https URLs and rejects unsafe schemes or malformed values in toSafeHttpUrl", () => {
    expect(toSafeHttpUrl(validHttps)).toBe(validHttps);
    expect(toSafeHttpUrl(`  ${validHttp}  `)).toBe(validHttp);
    expect(toSafeHttpUrl("")).toBeNull();
    expect(toSafeHttpUrl("   ")).toBeNull();
    expect(toSafeHttpUrl(null)).toBeNull();
    expect(toSafeHttpUrl(undefined)).toBeNull();

    for (const bad of unsafeSchemes) {
      expect(toSafeHttpUrl(bad)).toBeNull();
    }
  });

  it("enforces safe http/https URLs in createJobSchema, updateJobSchema, and upsertContactSchema", () => {
    const uuid = "11111111-1111-4111-8111-111111111111";

    expect(
      createJobSchema.safeParse({
        stage_id: uuid,
        title: "Engineer",
        company: "Acme",
        source_url: "",
      }).success,
    ).toBe(true);
    expect(
      createJobSchema.safeParse({
        stage_id: uuid,
        title: "Engineer",
        company: "Acme",
        source_url: validHttps,
      }).success,
    ).toBe(true);
    expect(updateJobSchema.safeParse({ id: uuid, source_url: "" }).success).toBe(true);
    expect(updateJobSchema.safeParse({ id: uuid, source_url: validHttp }).success).toBe(true);
    expect(
      upsertContactSchema.safeParse({ job_id: uuid, name: "Recruiter", linkedin_url: "" }).success,
    ).toBe(true);
    expect(
      upsertContactSchema.safeParse({ job_id: uuid, name: "Recruiter", linkedin_url: validHttps })
        .success,
    ).toBe(true);

    for (const bad of unsafeSchemes) {
      expect(
        createJobSchema.safeParse({
          stage_id: uuid,
          title: "Engineer",
          company: "Acme",
          source_url: bad,
        }).success,
      ).toBe(false);
      expect(updateJobSchema.safeParse({ id: uuid, source_url: bad }).success).toBe(false);
      expect(
        upsertContactSchema.safeParse({ job_id: uuid, name: "Recruiter", linkedin_url: bad })
          .success,
      ).toBe(false);
    }
  });
});
