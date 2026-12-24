import { redirect } from '@sveltejs/kit';
import { readSession } from '$lib/server/auth';
import { apiFetch } from '$lib/server/config';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ request, url }) => {
	const session = readSession(request.headers.get('cookie'));
	// A user on a temporary password from an admin reset may only change their
	// password until it is replaced (ADR 0012). The session flag can go stale
	// the moment the user changes their password from /profile, so when it is
	// set we refresh against the backend, which is the source of truth.
	let mustChangePassword = session?.mustChangePassword === true;
	if (mustChangePassword && session) {
		try {
			const res = await apiFetch('me', {
				headers: { authorization: `Bearer ${session.token}` }
			});
			const body = (await res.json().catch(() => null)) as { must_change_password?: boolean } | null;
			mustChangePassword = body?.must_change_password === true;
		} catch {
			/* backend unreachable: fall back to the session flag */
		}
	}
	if (mustChangePassword && url.pathname !== '/profile') {
		throw redirect(303, '/profile');
	}
	// The username quick-switch menu lists the caller's joined teams, so the
	// root layout carries them for both the personal and team navbars.
	let teams: { id: string; name: string; role: string }[] = [];
	if (session) {
		try {
			const res = await apiFetch('teams', {
				headers: { authorization: `Bearer ${session.token}` }
			});
			if (res.ok) teams = await res.json();
		} catch {
			/* backend unreachable: fall back to an empty list */
		}
	}
	return {
		user: session ? { username: session.username, isAdmin: session.isAdmin } : null,
		teams
	};
}
