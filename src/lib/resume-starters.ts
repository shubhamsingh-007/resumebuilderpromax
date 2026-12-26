// What a brand-new resume contains, the sections a person can add to it, and the
// made-up sample person shown in the template previews.

export interface AddContentOption {
  id: string;
  /** How the section is stored: one text, groups of comma-separated items, or dated entries. */
  type: string;
  title: string;
  description: string;
}

/** Everything the "Add content" window offers, in the order it is shown. */
export const ADD_CONTENT_OPTIONS: AddContentOption[] = [
  {
    id: "summary",
    type: "summary",
    title: "Summary",
    description: "Add a short summary of your key strengths, experience, and career goals.",
  },
  {
    id: "education",
    type: "education",
    title: "Education",
    description: "Add your degrees and schools. Include your focus, honors, or exchange terms.",
  },
  {
    id: "experience",
    type: "experience",
    title: "Professional Experience",
    description: "Add your professional roles and employer history including internships.",
  },
  {
    id: "skills",
    type: "skills",
    title: "Skills",
    description: "Add your hard and soft skills that help you stand out from the crowd.",
  },
  {
    id: "languages",
    type: "skills",
    title: "Languages",
    description: "Add your languages and proficiency level to show your communication range.",
  },
  {
    id: "certifications",
    type: "certifications",
    title: "Certificates",
    description: "Add your industry certificates or licences. Include issuer and date earned.",
  },
  {
    id: "interests",
    type: "skills",
    title: "Interests",
    description: "Add relevant personal interests that support your career story and cultural fit.",
  },
  {
    id: "projects",
    type: "projects",
    title: "Projects",
    description:
      "Add key projects you participated in and highlight your challenges, role, and impact.",
  },
  {
    id: "courses",
    type: "courses",
    title: "Courses",
    description: "Add online or in-person courses and trainings you joined and completed.",
  },
  {
    id: "awards",
    type: "awards",
    title: "Awards",
    description: "Add your awards and recognitions from industry, competitions, or academia.",
  },
  {
    id: "organisations",
    type: "organisations",
    title: "Organisations",
    description: "Add your memberships or volunteering with organisations including your role.",
  },
  {
    id: "publications",
    type: "publications",
    title: "Publications",
    description: "Add publications, articles, or books you wrote or contributed to.",
  },
  {
    id: "references",
    type: "references",
    title: "References",
    description: "Add your references from managers or coworkers, including their contact details.",
  },
  {
    id: "declaration",
    type: "declaration",
    title: "Declaration",
    description: "Add your declaration with the place, date, and your name.",
  },
  {
    id: "custom",
    type: "custom",
    title: "Custom",
    description: "Add a custom section for anything else, or combine sections cleanly.",
  },
];

export interface StarterEntry {
  id: string;
  role: string;
  org: string;
  location: string;
  startDate: string;
  endDate: string;
  present: boolean;
  description: string;
  visible: boolean;
}

export interface StarterSkillGroup {
  id: string;
  group: string;
  items: string;
  visible: boolean;
}

export interface StarterSection {
  id: string;
  type: string;
  /** Which "Add content" option made it; picks the icon when several options share a type. */
  kind: string;
  title: string;
  visible: boolean;
  column: "main" | "sidebar";
  summaryText?: string;
  summaryVisible?: boolean;
  skills?: StarterSkillGroup[];
  items?: StarterEntry[];
}

export function emptyEntry(id: string): StarterEntry {
  return {
    id,
    role: "",
    org: "",
    location: "",
    startDate: "",
    endDate: "",
    present: false,
    description: "",
    visible: true,
  };
}

/** A new, empty section for one "Add content" option. `stamp` keeps its ids unique. */
export function buildSection(option: AddContentOption, stamp: string): StarterSection {
  const base = {
    id: `sec-${stamp}`,
    type: option.type,
    kind: option.id,
    title: option.id === "custom" ? "Custom Section" : option.title,
    visible: true,
    column: "main" as const,
  };
  if (option.type === "summary") return { ...base, summaryText: "", summaryVisible: true };
  if (option.type === "skills") {
    const group = option.id === "skills" ? "Core Skills" : option.title;
    return { ...base, skills: [{ id: `sk-${stamp}`, group, items: "", visible: true }] };
  }
  return { ...base, items: [emptyEntry(`item-${stamp}`)] };
}

export const CONTACT_ORDER = ["email", "phone", "location", "linkedin", "website"];

/** Keep an editor-only placeholder when the person deletes their last resume. */
export function deleteResumeFromList<T extends { id: string }>(
  resumes: T[],
  targetId: string,
  makePlaceholder: () => T,
): T[] {
  const remaining = resumes.filter((resume) => resume.id !== targetId);
  return remaining.length > 0 ? remaining : [makePlaceholder()];
}

export function blankPersonal() {
  return {
    fullName: "",
    title: "",
    photo: "",
    contactOrder: [...CONTACT_ORDER],
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    linkedinLabel: "",
    website: "",
    websiteLabel: "",
    customLinks: [] as Array<{ id: string; label: string; url: string }>,
  };
}

interface BlankCheck {
  started?: boolean;
  personal?: Record<string, unknown>;
  sections?: unknown[];
}

function hasAnyCustomLink(personal: Record<string, unknown>): boolean {
  const links = personal["customLinks"];
  if (!Array.isArray(links)) return false;
  return links.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const rec = entry as Record<string, unknown>;
    return (
      (typeof rec["label"] === "string" && rec["label"].trim() !== "") ||
      (typeof rec["url"] === "string" && rec["url"].trim() !== "")
    );
  });
}

/**
 * True for the empty placeholder a first-time visitor has before choosing a template.
 * A blank resume the person created from a template is marked `started`, so it is theirs to keep.
 */
export function isUntouchedBlank(resume: BlankCheck): boolean {
  if (resume.started === true) return false;
  if ((resume.sections ?? []).length > 0) return false;
  const personal = resume.personal ?? {};
  if (hasAnyCustomLink(personal)) return false;
  return [
    "fullName",
    "title",
    "photo",
    "email",
    "phone",
    "location",
    "linkedin",
    "linkedinLabel",
    "website",
    "websiteLabel",
  ].every((key) => !personal[key]);
}

/** True while a resume holds nothing the person wrote: no sections and no personal details (a photo aside). */
export function isEmptyResume(resume: BlankCheck): boolean {
  if ((resume.sections ?? []).length > 0) return false;
  const personal = resume.personal ?? {};
  if (hasAnyCustomLink(personal)) return false;
  return [
    "fullName",
    "title",
    "email",
    "phone",
    "location",
    "linkedin",
    "linkedinLabel",
    "website",
    "websiteLabel",
  ].every((key) => !personal[key]);
}

/** The made-up person every template preview is filled with. */
export function johnDoeContent() {
  const entry = (
    id: string,
    role: string,
    org: string,
    location: string,
    startDate: string,
    endDate: string,
    description: string,
  ): StarterEntry => ({
    id,
    role,
    org,
    location,
    startDate,
    endDate,
    present: endDate === "",
    description,
    visible: true,
  });

  return {
    personal: {
      ...blankPersonal(),
      fullName: "John Doe",
      title: "Project Manager",
      email: "john.doe@example.com",
      phone: "+1 555 010 2030",
      location: "Chicago, IL",
      linkedin: "https://www.linkedin.com/in/john-doe/",
    },
    sections: [
      {
        id: "jd-summary",
        type: "summary",
        kind: "summary",
        title: "Summary",
        visible: true,
        column: "main",
        summaryVisible: true,
        summaryText:
          "Project Manager with **7 years of experience** leading cross-functional teams in software and operations. Known for clear stakeholder communication, realistic planning and delivering **on time and within budget**.",
      },
      {
        id: "jd-exp",
        type: "experience",
        kind: "experience",
        title: "Professional Experience",
        visible: true,
        column: "main",
        items: [
          entry(
            "jd-exp-1",
            "Senior Project Manager",
            "Northwind Digital",
            "Chicago, IL",
            "2021-03",
            "",
            "• Led a **12-person team** delivering a customer portal used by **40,000+ clients**.\n• Cut average release time by **30%** by introducing two-week delivery cycles.\n• Managed an annual project budget of **$2.4M** with no overruns.",
          ),
          entry(
            "jd-exp-2",
            "Project Coordinator",
            "Lakeside Logistics",
            "Milwaukee, WI",
            "2018-06",
            "2021-02",
            "• Coordinated schedules and vendors for **15+ warehouse projects** a year.\n• Built a weekly status report that reduced escalations by **25%**.",
          ),
          entry(
            "jd-exp-3",
            "Operations Analyst",
            "Brightpath Services",
            "Madison, WI",
            "2016-08",
            "2018-05",
            "• Mapped service workflows and removed **6 redundant approval steps**.\n• Prepared monthly capacity reports for the operations leadership team.",
          ),
        ],
      },
      {
        id: "jd-edu",
        type: "education",
        kind: "education",
        title: "Education",
        visible: true,
        column: "sidebar",
        items: [
          entry(
            "jd-edu-1",
            "B.S. in Business Administration",
            "University of Wisconsin",
            "Madison, WI",
            "2012-09",
            "2016-05",
            "Graduated with honors.",
          ),
        ],
      },
      {
        id: "jd-skills",
        type: "skills",
        kind: "skills",
        title: "Skills",
        visible: true,
        column: "sidebar",
        skills: [
          {
            id: "jd-sk-1",
            group: "Management",
            items: "Project Planning, Risk Management, Budgeting, Stakeholder Communication",
            visible: true,
          },
          {
            id: "jd-sk-2",
            group: "Tools",
            items: "Jira, Asana, Microsoft Project, Excel, Confluence",
            visible: true,
          },
        ],
      },
      {
        id: "jd-certs",
        type: "certifications",
        kind: "certifications",
        title: "Certificates",
        visible: true,
        column: "sidebar",
        items: [
          {
            ...entry(
              "jd-cert-1",
              "Project Management Professional (PMP)",
              "PMI",
              "",
              "2020-04",
              "x",
              "",
            ),
            endDate: "",
          },
          {
            ...entry(
              "jd-cert-2",
              "Certified ScrumMaster (CSM)",
              "Scrum Alliance",
              "",
              "2019-09",
              "x",
              "",
            ),
            endDate: "",
          },
        ],
      },
      {
        id: "jd-lang",
        type: "skills",
        kind: "languages",
        title: "Languages",
        visible: true,
        column: "sidebar",
        skills: [
          {
            id: "jd-lang-1",
            group: "Languages",
            items: "English (native), Spanish (conversational)",
            visible: true,
          },
        ],
      },
    ],
  };
}
