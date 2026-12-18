export const SUMMARY_SUBHEADING_ID = "summary";

export interface ResumeSubheading {
  id: string;
  visible?: boolean;
}

export interface ResumeContentSection {
  id: string;
  type: string;
  visible: boolean;
  summaryVisible?: boolean;
  items?: ResumeSubheading[];
  skills?: ResumeSubheading[];
}

export function isSubheadingVisible(subheading: ResumeSubheading): boolean {
  return subheading.visible !== false;
}

export function hasVisibleSubheading(section: ResumeContentSection): boolean {
  if (section.type === "summary") return section.summaryVisible !== false;
  const children = section.type === "skills" ? (section.skills ?? []) : (section.items ?? []);
  return children.some(isSubheadingVisible);
}

/** A main heading is visible only while at least one of its subheadings is visible. */
export function isSectionVisible(section: ResumeContentSection): boolean {
  return section.visible && hasVisibleSubheading(section);
}

/** Adds the new visibility fields without changing existing saved or imported content. */
export function normalizeSectionVisibility<T extends ResumeContentSection>(section: T): T {
  return {
    ...section,
    ...(section.type === "summary" ? { summaryVisible: section.summaryVisible ?? true } : {}),
    ...(section.items
      ? { items: section.items.map((item) => ({ ...item, visible: item.visible ?? true })) }
      : {}),
    ...(section.skills
      ? { skills: section.skills.map((group) => ({ ...group, visible: group.visible ?? true })) }
      : {}),
  };
}

export function updateSubheadingVisibility<T extends ResumeContentSection>(
  section: T,
  subheadingId: string,
  visible: boolean,
): T {
  let next = section;
  if (section.type === "summary") {
    if (subheadingId !== SUMMARY_SUBHEADING_ID) return section;
    next = { ...section, summaryVisible: visible };
  } else if (section.type === "skills") {
    next = {
      ...section,
      skills: (section.skills ?? []).map((group) =>
        group.id === subheadingId ? { ...group, visible } : group,
      ),
    };
  } else {
    next = {
      ...section,
      items: (section.items ?? []).map((item) =>
        item.id === subheadingId ? { ...item, visible } : item,
      ),
    };
  }

  // Showing any child restores the parent; hiding the last visible child hides it.
  return { ...next, visible: visible || hasVisibleSubheading(next) };
}

export function reorderSectionSubheadings<T extends ResumeContentSection>(
  section: T,
  activeId: string,
  overId: string,
): T {
  if (section.type === "summary" || activeId === overId) return section;
  const key = section.type === "skills" ? "skills" : "items";
  const children = section[key] ?? [];
  const from = children.findIndex((child) => child.id === activeId);
  const to = children.findIndex((child) => child.id === overId);
  if (from < 0 || to < 0) return section;

  const reordered = [...children];
  const [moved] = reordered.splice(from, 1);
  if (!moved) return section;
  reordered.splice(to, 0, moved);
  return { ...section, [key]: reordered };
}
