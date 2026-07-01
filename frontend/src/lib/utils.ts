/**
 * lib/utils.ts — Shared utility functions.
 *
 * cn(): Merges Tailwind CSS class names with conflict resolution.
 * Used by all shadcn/ui components and throughout the app.
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge class names with Tailwind conflict resolution.
 *
 * @example
 *   cn("px-2 py-1", "px-4")  // → "py-1 px-4"  (px-4 wins)
 *   cn("text-red-500", isActive && "text-blue-500")
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Parse the contact's tags JSON string into an array.
 *
 * @param tags - Raw JSON string from the API, e.g. '["tag1","tag2"]'
 * @returns Array of tag strings, empty array on parse failure.
 */
export function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Format an ISO datetime string for display.
 *
 * @param iso - ISO 8601 datetime string or null.
 * @returns Human-readable date string or "—" if null.
 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

/**
 * Return a direction badge colour class.
 *
 * @param direction - "D1" | "D2" | "Both" | "Unknown" | null
 */
export function directionColor(direction: string | null): string {
  switch (direction) {
    case "D1":
      return "bg-blue-100 text-blue-700";
    case "D2":
      return "bg-purple-100 text-purple-700";
    case "Both":
      return "bg-green-100 text-green-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}
