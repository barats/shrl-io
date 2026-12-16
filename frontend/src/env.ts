import { defineEnvVars } from '@sveltejs/kit/env';

// Declared environment variables (kit 3 replaced `$env/dynamic/private` with
// typed named exports). Mirrors the Frontend table in the root README.
export const variables = defineEnvVars({
	SHRL_API_URL: {
		description: 'Internal API address the UI proxies to',
		schema: (value) => (value ?? 'http://localhost:8080').replace(/\/+$/, '')
	},
	SHRL_DEFAULT_BASE_URL: {
		description: 'Base URL pre-selected when creating a Link',
		schema: (value) => value ?? 'http://localhost:8080'
	},
	SHRL_API_INTERNAL_SECRET: {
		description: 'Shared secret the Internal API demands on every request (ADR 0015)',
		schema: (value) => value || 'dev-internal-secret'
	},
	SHRL_SESSION_SECRET: {
		description: 'HMAC secret for signing UI session cookies (random per boot when unset)',
		schema: (value) => value
	},
	SHRL_SESSION_TTL: {
		description: 'UI session cookie lifetime in seconds',
		schema: (value) => (value === undefined ? 60 * 60 * 24 : Number(value))
	},
	SHRL_COOKIE_SECURE: {
		description: 'Set true to send the session cookie over TLS only',
		schema: (value) => value === 'true'
	}
});
