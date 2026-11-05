import type { LucideIcon } from "lucide-react";
import { Building2, Hammer, Package, SprayCan, Wrench } from "lucide-react";
import type { ServiceSlug } from "../types/database";

export interface ServiceDefinition {
  slug: ServiceSlug;
  title: string;
  shortTitle: string;
  summary: string;
  intro: string[];
  services: string[];
  idealFor: string[];
  approach: string[];
  image: string;
  imageAlt: string;
  icon: LucideIcon;
  metaDescription: string;
}

export const SERVICES: ServiceDefinition[] = [
  {
    slug: "construction-renovation",
    title: "Construction & Renovation",
    shortTitle: "Construction",
    summary:
      "Professional construction and renovation services designed to improve, restore, and develop residential and commercial spaces.",
    intro: [
      "From a new building to a full refurbishment, our construction and renovation team plans each stage carefully so work is completed safely, on schedule, and to the standard you expect.",
      "We work with homeowners, property owners, businesses, and institutions, keeping you informed at every stage from initial assessment to final handover.",
    ],
    services: [
      "Building Construction",
      "Home and Office Renovation",
      "Structural Works",
      "Finishing and Fit-Out",
      "Property Improvements",
    ],
    idealFor: ["Homeowners planning an extension or refurbishment", "Businesses fitting out new or existing premises", "Property owners improving rental or commercial units"],
    approach: ["Site assessment and clear scope of work", "Planned programme with defined milestones", "Safety-first site management and final inspection"],
    image: "https://images.pexels.com/photos/38706737/pexels-photo-38706737/free-photo-of-happy-construction-workers-on-scaffolding-in-abuja.jpeg?auto=compress&dpr=1&h=900&w=700",
    imageAlt: "Construction workers wearing safety gear on scaffolding at a building site in Abuja",
    icon: Hammer,
    metaDescription:
      "Construction and renovation services in building construction, home and office renovation, structural works, fit-out and property improvements.",
  },
  {
    slug: "procurement",
    title: "Procurement & Supplies",
    shortTitle: "Procurement",
    summary:
      "Reliable procurement and supply solutions connecting clients with quality materials, equipment, and essential business resources.",
    intro: [
      "We source the materials, equipment, and everyday business supplies you need, coordinating suppliers, delivery, and records so you have one point of contact for purchasing.",
      "Whether you need a single item or a planned bulk order for a project, we help you compare options and keep your procurement organised.",
    ],
    services: [
      "General Procurement",
      "Office and Industrial Supplies",
      "Building Materials",
      "Equipment and Tools",
      "Bulk Purchases",
      "Sourcing and Supply Coordination",
    ],
    idealFor: ["Contractors needing building materials on schedule", "Offices and institutions restocking supplies", "Businesses looking for a single supplier for recurring needs"],
    approach: ["Clear specification of items and quantities", "Supplier comparison and transparent quotations", "Delivery coordination and order records"],
    image: "https://images.pexels.com/photos/13758314/pexels-photo-13758314.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    imageAlt: "Organised warehouse shelves stocked with building materials and supplies",
    icon: Package,
    metaDescription:
      "Procurement and supply services for building materials, office and industrial supplies, equipment, tools, bulk purchases and supply coordination.",
  },
  {
    slug: "cleaning",
    title: "Cleaning Services",
    shortTitle: "Cleaning",
    summary:
      "Professional cleaning solutions that create healthier, cleaner, and more comfortable environments.",
    intro: [
      "Our cleaning teams deliver consistent, thorough results for offices, commercial premises, and homes, from routine upkeep to deep cleaning after building work.",
      "We agree the scope and schedule with you in advance, so your premises stay presentable and hygienic without disrupting daily operations.",
    ],
    services: [
      "Office and Commercial Cleaning",
      "Residential Cleaning",
      "Deep Cleaning",
      "Post-Construction Cleaning",
      "Fumigation and Sanitization",
    ],
    idealFor: ["Offices and commercial premises needing regular cleaning", "Households preparing for guests or a move", "Property managers handling cleaning after tenants or works"],
    approach: ["Scope and schedule agreed before work starts", "Trained teams using appropriate cleaning methods", "Checklist-based final walkthrough"],
    image: "https://images.pexels.com/photos/5789363/pexels-photo-5789363.jpeg?auto=compress&dpr=1&h=900&w=700",
    imageAlt: "Man in a work uniform sweeping debris beneath a concrete bridge in Nigeria",
    icon: SprayCan,
    metaDescription:
      "Office, commercial and residential cleaning, deep cleaning, post-construction cleaning, fumigation and sanitization services.",
  },
  {
    slug: "facility-maintenance",
    title: "Facility & Property Maintenance",
    shortTitle: "Facility Maintenance",
    summary:
      "Comprehensive property maintenance solutions that keep buildings, equipment, and facilities operating efficiently.",
    intro: [
      "We help property owners and facility managers keep buildings running smoothly through planned routine maintenance and dependable callouts when something needs attention.",
      "Our preventive maintenance plans reduce unexpected breakdowns and give you a clear record of work carried out across your properties.",
    ],
    services: [
      "Routine Maintenance",
      "Plumbing Services",
      "Electrical Services",
      "HVAC Maintenance",
      "Property Management Support",
      "Preventive Maintenance",
    ],
    idealFor: ["Commercial buildings with ongoing facility needs", "Property owners with multiple units", "Institutions requiring scheduled upkeep"],
    approach: ["Site inspection and maintenance schedule", "Qualified technicians for plumbing, electrical and HVAC work", "Service records for every visit"],
    image: "https://images.pexels.com/photos/36453960/pexels-photo-36453960/free-photo-of-portrait-of-an-african-engineer-in-safety-gear.jpeg?auto=compress&dpr=1&h=900&w=700",
    imageAlt: "African engineer wearing a hard hat and safety gear",
    icon: Building2,
    metaDescription:
      "Facility and property maintenance including routine and preventive maintenance, plumbing, electrical and HVAC services.",
  },
  {
    slug: "repairs-maintenance",
    title: "Repairs & General Maintenance",
    shortTitle: "Repairs",
    summary:
      "Practical repair and maintenance solutions delivered with attention to detail and quality workmanship.",
    intro: [
      "From a leaking tap to a damaged door, our repair team fixes problems quickly and tidily, leaving your home or workplace in good order.",
      "We provide clear descriptions of the work needed before we start, so you know what to expect and what it will involve.",
    ],
    services: [
      "Plumbing Repairs",
      "Electrical Repairs",
      "Carpentry and Joinery",
      "Painting and Finishing",
      "General Fixing and Maintenance",
    ],
    idealFor: ["Homeowners needing practical repairs", "Offices needing quick fixes to keep operating", "Landlords preparing units between tenants"],
    approach: ["Clear assessment of the problem before work begins", "Tidy, respectful workmanship on site", "Confirmation the job is complete before we leave"],
    image: "https://images.pexels.com/photos/11321790/pexels-photo-11321790.jpeg?auto=compress&dpr=1&h=900&w=700",
    imageAlt: "African construction worker wearing a safety helmet and protective gear",
    icon: Wrench,
    metaDescription:
      "Repair and general maintenance services including plumbing and electrical repairs, carpentry, painting and general fixing.",
  },
];

export function getService(slug: string | undefined): ServiceDefinition | undefined {
  return SERVICES.find((service) => service.slug === slug);
}

export function isServiceSlug(value: string): value is ServiceSlug {
  return SERVICES.some((service) => service.slug === value);
}
