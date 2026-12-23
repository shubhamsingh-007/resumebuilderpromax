export interface SectionFieldConfig {
  /** Heading shown at the top of the entry edit card when the entry title is empty. */
  entryTitle: string;
  /** Subtitle under the section heading inside the entry edit card. */
  entrySubtitle: string;
  /** Label for the "+ Add ..." button on the section list screen. */
  addButtonLabel: string;
  /** Primary field label (e.g. "Interest", "Language", "Skill Group", "Job Title", "Degree"). */
  primaryLabel: string;
  /** Primary field placeholder (e.g. "Enter Interest / Hobby"). */
  primaryPlaceholder: string;
  /** Secondary field label (e.g. "Additional information", "Skills", "Employer", "School"). */
  secondaryLabel: string;
  /** Secondary field placeholder. */
  secondaryPlaceholder: string;
  /** Location field label (dated/entry sections). */
  locationLabel: string;
  /** Location field placeholder (dated/entry sections). */
  locationPlaceholder: string;
  /** Description / Additional information label (dated/entry sections). */
  descriptionLabel: string;
  /** Description / Additional information placeholder (dated/entry sections). */
  descriptionPlaceholder: string;
  /** Whether a skills-type section (Interests, Languages) should use the full RichTextField toolbar. */
  useRichText: boolean;
}

const DEFAULT_CONFIG: SectionFieldConfig = {
  entryTitle: "Edit Entry",
  entrySubtitle: "Update the details for this entry.",
  addButtonLabel: "+ Add Entry",
  primaryLabel: "Title",
  primaryPlaceholder: "Enter Title",
  secondaryLabel: "Subtitle / Organisation",
  secondaryPlaceholder: "Enter Subtitle or Organisation",
  locationLabel: "Location",
  locationPlaceholder: "Location (optional)",
  descriptionLabel: "Description",
  descriptionPlaceholder: "Enter details or bullet points.",
  useRichText: false,
};

const CONFIG_BY_KIND: Record<string, SectionFieldConfig> = {
  summary: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Summary",
    entrySubtitle: "Highlight your key strengths, experience, and career goals.",
    primaryLabel: "Professional summary",
    primaryPlaceholder:
      "Write a concise professional summary. Select text and press B to make key numbers bold.",
    descriptionLabel: "Professional summary",
    descriptionPlaceholder:
      "Write a concise professional summary. Select text and press B to make key numbers bold.",
    useRichText: true,
  },
  experience: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Experience",
    entrySubtitle: "Add your role, employer, dates, and key achievements.",
    addButtonLabel: "+ Add Experience",
    primaryLabel: "Job Title",
    primaryPlaceholder: "Enter Job Title (e.g. Senior Business Analyst)",
    secondaryLabel: "Employer",
    secondaryPlaceholder: "Enter Employer / Company",
    locationLabel: "Location",
    locationPlaceholder: "City, Country or Remote",
    descriptionLabel: "Description",
    descriptionPlaceholder:
      "• Quantified achievements. Select a number and press B to make it bold.",
    useRichText: true,
  },
  internship: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Internship",
    entrySubtitle: "Add your internship role, company, and key contributions.",
    addButtonLabel: "+ Add Internship",
    primaryLabel: "Role",
    primaryPlaceholder: "Enter Intern Role",
    secondaryLabel: "Company",
    secondaryPlaceholder: "Enter Company / Organisation",
    locationLabel: "Location",
    locationPlaceholder: "City, Country or Remote",
    descriptionLabel: "Description",
    descriptionPlaceholder: "• Key projects and outcomes from your internship.",
    useRichText: true,
  },
  education: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Education",
    entrySubtitle: "Add your degree, school, dates, and academic highlights.",
    addButtonLabel: "+ Add Education",
    primaryLabel: "Degree",
    primaryPlaceholder: "Enter Degree / Field of Study (e.g. B.Tech in Computer Science)",
    secondaryLabel: "School",
    secondaryPlaceholder: "Enter School / University",
    locationLabel: "Location",
    locationPlaceholder: "City, Country",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Enter GPA, honors, relevant coursework, or exchange terms.",
    useRichText: true,
  },
  skills: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Skill Group",
    entrySubtitle: "Group related skills together.",
    addButtonLabel: "+ Add Skill Group",
    primaryLabel: "Skill Group",
    primaryPlaceholder: "Category (e.g. Technical Skills, Product & Agile)",
    secondaryLabel: "Skills",
    secondaryPlaceholder: "Comma-separated skills (e.g. SQL, Python, Salesforce)",
    useRichText: false,
  },
  languages: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Language",
    entrySubtitle: "Add a language and your proficiency level or notes.",
    addButtonLabel: "+ Add Language",
    primaryLabel: "Language",
    primaryPlaceholder: "Enter Language (e.g. English, Hindi, Spanish)",
    secondaryLabel: "Additional information",
    secondaryPlaceholder:
      "Enter proficiency level or additional information (e.g. Native, Fluent, C1)",
    useRichText: true,
  },
  interests: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Interest",
    entrySubtitle: "Add a personal interest or hobby.",
    addButtonLabel: "+ Add Interest",
    primaryLabel: "Interest",
    primaryPlaceholder: "Enter Interest / Hobby",
    secondaryLabel: "Additional information",
    secondaryPlaceholder: "Enter additional information",
    useRichText: true,
  },
  certifications: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Certificate",
    entrySubtitle: "Add your certificate, issuing organisation, and additional details.",
    addButtonLabel: "+ Add Certificate",
    primaryLabel: "Certificate",
    primaryPlaceholder: "Enter Certificate / Licence Name",
    secondaryLabel: "Issuer",
    secondaryPlaceholder: "Enter Issuing Organisation (e.g. AWS, Salesforce, PMI)",
    locationLabel: "Credential ID / Location",
    locationPlaceholder: "Credential ID or Location (optional)",
    descriptionLabel: "Additional information",
    descriptionPlaceholder: "Enter additional information about this certificate",
    useRichText: true,
  },
  certificates: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Certificate",
    entrySubtitle: "Add your certificate, issuing organisation, and additional details.",
    addButtonLabel: "+ Add Certificate",
    primaryLabel: "Certificate",
    primaryPlaceholder: "Enter Certificate / Licence Name",
    secondaryLabel: "Issuer",
    secondaryPlaceholder: "Enter Issuing Organisation (e.g. AWS, Salesforce, PMI)",
    locationLabel: "Credential ID / Location",
    locationPlaceholder: "Credential ID or Location (optional)",
    descriptionLabel: "Additional information",
    descriptionPlaceholder: "Enter additional information about this certificate",
    useRichText: true,
  },
  projects: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Project",
    entrySubtitle: "Highlight the project, your role, and measurable outcomes.",
    addButtonLabel: "+ Add Project",
    primaryLabel: "Project Title",
    primaryPlaceholder: "Enter Project Title",
    secondaryLabel: "Subtitle / Organisation",
    secondaryPlaceholder: "Enter Role, Client, or Organisation",
    locationLabel: "Location / Link",
    locationPlaceholder: "Location or URL (optional)",
    descriptionLabel: "Description",
    descriptionPlaceholder: "• Describe the problem, your role, and measurable impact.",
    useRichText: true,
  },
  courses: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Course",
    entrySubtitle: "Add a completed course or training program.",
    addButtonLabel: "+ Add Course",
    primaryLabel: "Course Title",
    primaryPlaceholder: "Enter Course Name",
    secondaryLabel: "Institution / Platform",
    secondaryPlaceholder: "Enter Institution or Platform (e.g. Coursera, Udemy)",
    locationLabel: "Location",
    locationPlaceholder: "Online or City (optional)",
    descriptionLabel: "Additional information",
    descriptionPlaceholder: "Enter key topics covered or capstone highlights.",
    useRichText: true,
  },
  awards: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Award",
    entrySubtitle: "Add an award, honor, or competition recognition.",
    addButtonLabel: "+ Add Award",
    primaryLabel: "Award Title",
    primaryPlaceholder: "Enter Award or Recognition",
    secondaryLabel: "Issuer",
    secondaryPlaceholder: "Enter Awarding Organisation",
    locationLabel: "Location",
    locationPlaceholder: "Location (optional)",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Enter context or achievement details.",
    useRichText: true,
  },
  organisations: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Organisation",
    entrySubtitle: "Add your membership, leadership, or volunteering role.",
    addButtonLabel: "+ Add Organisation",
    primaryLabel: "Role / Position",
    primaryPlaceholder: "Enter Role or Membership Title",
    secondaryLabel: "Organisation",
    secondaryPlaceholder: "Enter Organisation Name",
    locationLabel: "Location",
    locationPlaceholder: "City, Country",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Enter your contributions or activities.",
    useRichText: true,
  },
  publications: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Publication",
    entrySubtitle: "Add an article, research paper, or book you contributed to.",
    addButtonLabel: "+ Add Publication",
    primaryLabel: "Publication Title",
    primaryPlaceholder: "Enter Article, Paper, or Book Title",
    secondaryLabel: "Publisher / Journal",
    secondaryPlaceholder: "Enter Publisher, Journal, or Conference",
    locationLabel: "DOI / Location",
    locationPlaceholder: "DOI, Link, or Location (optional)",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Enter abstract, co-authors, or summary.",
    useRichText: true,
  },
  references: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Reference",
    entrySubtitle: "Add a manager, mentor, or coworker reference.",
    addButtonLabel: "+ Add Reference",
    primaryLabel: "Name",
    primaryPlaceholder: "Enter Reference Name",
    secondaryLabel: "Position / Organisation",
    secondaryPlaceholder: "Enter Job Title & Company",
    locationLabel: "Contact (Email / Phone)",
    locationPlaceholder: "Email address or phone number",
    descriptionLabel: "Additional information",
    descriptionPlaceholder: "Enter relationship or availability note.",
    useRichText: true,
  },
  declaration: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Declaration",
    entrySubtitle: "Add your formal declaration with place and name.",
    addButtonLabel: "+ Add Declaration",
    primaryLabel: "Full Name",
    primaryPlaceholder: "Enter Your Full Name",
    secondaryLabel: "Place",
    secondaryPlaceholder: "Enter City / Place",
    locationLabel: "Additional detail",
    locationPlaceholder: "Optional note",
    descriptionLabel: "Declaration Text",
    descriptionPlaceholder:
      "I hereby declare that the information provided above is true to the best of my knowledge.",
    useRichText: true,
  },
  custom: {
    ...DEFAULT_CONFIG,
    entryTitle: "Edit Entry",
    entrySubtitle: "Add details for this custom section entry.",
    addButtonLabel: "+ Add Entry",
    primaryLabel: "Title",
    primaryPlaceholder: "Enter Title",
    secondaryLabel: "Subtitle",
    secondaryPlaceholder: "Enter Subtitle or Organisation",
    locationLabel: "Location",
    locationPlaceholder: "Location (optional)",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Enter details or additional information.",
    useRichText: true,
  },
};

export function getSectionFieldConfig(sec: {
  kind?: string;
  type?: string;
  title?: string;
}): SectionFieldConfig {
  const key = (sec.kind || sec.type || "custom").toLowerCase();
  if (CONFIG_BY_KIND[key]) return CONFIG_BY_KIND[key]!;
  // Infer from title for legacy sections that predate `kind`
  const title = (sec.title || "").toLowerCase();
  if (title.includes("interest") || title.includes("hobb")) return CONFIG_BY_KIND["interests"]!;
  if (title.includes("language")) return CONFIG_BY_KIND["languages"]!;
  if (title.includes("certif")) return CONFIG_BY_KIND["certifications"]!;
  if (title.includes("intern")) return CONFIG_BY_KIND["internship"]!;
  if (title.includes("project")) return CONFIG_BY_KIND["projects"]!;
  if (title.includes("award") || title.includes("achieve")) return CONFIG_BY_KIND["awards"]!;
  if (title.includes("course")) return CONFIG_BY_KIND["courses"]!;
  if (title.includes("educat")) return CONFIG_BY_KIND["education"]!;
  if (title.includes("skill")) return CONFIG_BY_KIND["skills"]!;
  if (title.includes("experience") || title.includes("work")) return CONFIG_BY_KIND["experience"]!;
  return DEFAULT_CONFIG;
}
