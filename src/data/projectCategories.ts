import type { ProjectCategory, ServiceSlug } from "../types/database";

export interface ProjectCategoryCard {
  value: ProjectCategory;
  label: string;
  description: string;
  serviceSlug: ServiceSlug;
}

export const PROJECT_CATEGORY_CARDS: ProjectCategoryCard[] = [
  { value: "construction", label: "Construction", description: "New builds and structural works", serviceSlug: "construction-renovation" },
  { value: "renovation", label: "Renovation", description: "Homes and offices restored and refitted", serviceSlug: "construction-renovation" },
  { value: "cleaning", label: "Cleaning", description: "Commercial, residential and post-works cleaning", serviceSlug: "cleaning" },
  { value: "maintenance", label: "Maintenance", description: "Facility upkeep, plumbing and electrical", serviceSlug: "facility-maintenance" },
  { value: "procurement", label: "Procurement", description: "Supplies, materials and equipment", serviceSlug: "procurement" },
];

export function getCategoryLabel(category: ProjectCategory): string {
  return PROJECT_CATEGORY_CARDS.find((card) => card.value === category)?.label ?? category;
}

export function isProjectCategory(value: string | null): value is ProjectCategory {
  return PROJECT_CATEGORY_CARDS.some((card) => card.value === value);
}
