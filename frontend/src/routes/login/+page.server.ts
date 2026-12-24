import { redirect } from '@sveltejs/kit';
import { readSession } from '$lib/server/auth';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ request }) => {
	if (readSession(request.headers.get('cookie'))) {
		throw redirect(303, '/');
	}
}
