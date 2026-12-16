import {
	SHRL_API_URL,
	SHRL_DEFAULT_BASE_URL,
	SHRL_API_INTERNAL_SECRET,
	SHRL_SESSION_SECRET,
	SHRL_SESSION_TTL,
	SHRL_COOKIE_SECURE
} from '$app/env/private';

function randomSecret(): string {
	return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export const config = {
	apiUrl: SHRL_API_URL,
	defaultBaseURL: SHRL_DEFAULT_BASE_URL,
	// The shared secret the Internal API demands on every request (ADR 0015).
	// Both sides must agree; in production set SHRL_API_INTERNAL_SECRET on the
	// api and the frontend to the same value.
	internalSecret: SHRL_API_INTERNAL_SECRET,
	sessionSecret: SHRL_SESSION_SECRET || randomSecret(),
	sessionTtlSeconds: SHRL_SESSION_TTL,
	secureCookie: SHRL_COOKIE_SECURE
};

// apiFetch calls the Internal API with the shared secret header. Only the
// frontend server calls this; the secret never reaches the browser.
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
	const headers = new Headers(init.headers);
	headers.set('X-Shrl-Internal-Secret', config.internalSecret);
	return fetch(`${config.apiUrl}/${path}`, { ...init, headers });
}
