import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function mediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//.test(path) || path.startsWith("data:")) return path
  const base = import.meta.env.BASE_URL
  return `${base}${path.replace(/^\//, "")}`
}
