import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { formatDistanceToNow } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


export function distanceToNowUTC8(date: string | Date) {
  const d = new Date(date);
  return formatDistanceToNow(d, { addSuffix: true });
}

