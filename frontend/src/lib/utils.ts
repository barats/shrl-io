import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

// Compact relative age ("Today", "3d", "2w", "5mo", "1y") for list cells,
// computed in UTC to match the timestamp's date portion: timestamps are
// stored UTC and rendered without a timezone shift.
export function relativeDate(iso: string): string {
	const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
	if (!y || !m || !d) return iso.slice(0, 10);
	const now = new Date();
	const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
	const day = Date.UTC(y, m - 1, d);
	const days = Math.round((today - day) / 86_400_000);
	if (days <= 0) return 'Today';
	if (days === 1) return 'Yesterday';
	if (days < 7) return `${days}d`;
	if (days < 30) return `${Math.floor(days / 7)}w`;
	if (days < 365) return `${Math.floor(days / 30)}mo`;
	return `${Math.floor(days / 365)}y`;
}

// Absolute date ("Jan 12, 2025") for prose surfaces where a bare relative
// age would read wrong ("Member since 5mo"). UTC-fixed like relativeDate.
export function friendlyDate(iso: string): string {
	const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
	if (!y || !m || !d) return iso.slice(0, 10);
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(Date.UTC(y, m - 1, d));
}

// True once the Link's expiry timestamp has passed (inclusive boundary).
export function isExpired(iso: string | null | undefined): boolean {
	if (!iso) return false;
	const t = Date.parse(iso);
	return Number.isFinite(t) && Date.now() >= t;
}

// True while the Link's start timestamp is still in the future (inclusive
// boundary: at starts_at the Link is live).
export function isScheduled(iso: string | null | undefined): boolean {
	if (!iso) return false;
	const t = Date.parse(iso);
	return Number.isFinite(t) && Date.now() < t;
}

// Converts a datetime-local input value (the user's local time) to a UTC
// RFC 3339 timestamp for the API. Returns undefined for an empty input.
export function localInputToUTC(value: string): string | undefined {
	if (!value) return undefined;
	const d = new Date(value);
	return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

// Converts a UTC ISO timestamp to the value a datetime-local input expects,
// rendered in the browser's local timezone.
export function utcToLocalInput(iso: string | null | undefined): string {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Friendly local date + time ("Jan 2, 2027, 3:04 AM") for expiry display.
export function friendlyDateTime(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(d);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, "child"> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, "children"> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
