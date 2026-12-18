import type {
	AnalyticsResponse,
	ApiKey,
	BreakdownResponse,
	CompareLink,
	DashboardStats,
	DashboardTopLink,
	InviteCode,
	Link,
	Settings,
	Stats,
	StatsBreakdown,
	Team,
	TeamDetail,
	TeamMember,
	TeamRole,
	TimeseriesRow,
	User
} from './types';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`/api/${path}`, init);
	if (res.status === 401) {
		if (typeof window !== 'undefined') window.location.assign('/login');
		throw new Error('unauthorized');
	}
	if (!res.ok) {
		const text = await res.text().catch(() => '');
		let msg = `request failed (${res.status})`;
		try {
			msg = (JSON.parse(text) as { error?: string }).error ?? msg;
		} catch {
			if (text) msg = text;
		}
		if (typeof window !== 'undefined' && res.status === 403 && msg === 'password change required') {
			// A temp-password user can only change their password until they do.
			window.location.assign('/profile');
		}
		throw new Error(msg);
	}
	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
}

export interface CreateLinkInput {
	base_url?: string;
	destination: string;
	remark?: string;
	forward_utm?: boolean;
	expires_at?: string;
	starts_at?: string;
}

export const api = {
	async config(): Promise<{ defaultBaseURL: string }> {
		return req<{ defaultBaseURL: string }>('config');
	},

	async baseURLs(): Promise<string[]> {
		return req<string[]>('base-urls');
	},

	async createBaseURL(url: string): Promise<unknown> {
		return req('base-urls', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ base_url: url })
		});
	},

	async deleteBaseURL(url: string): Promise<void> {
		return req(`base-urls?url=${encodeURIComponent(url)}`, { method: 'DELETE' });
	},

	async listLinks(): Promise<Link[]> {
		return req<Link[]>('links');
	},

	async compareLinks(
		codeA: string,
		codeB: string,
		from?: string,
		to?: string
	): Promise<CompareLink[]> {
		const q = new URLSearchParams({ codes: `${codeA},${codeB}` });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<CompareLink[]>(`stats/compare?${q}`);
	},

	async createLink(input: CreateLinkInput): Promise<Link> {
		return req<Link>('links', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		});
	},

	async getLink(code: string): Promise<Link> {
		return req<Link>(`links/${encodeURIComponent(code)}`);
	},

	async updateLink(
		code: string,
		destination: string,
		remark = '',
		forwardUtm = false,
		// undefined keeps the current expiry, null clears it, a timestamp sets it.
		expiresAt: string | null | undefined = undefined,
		// Same three-state semantics for the start timestamp.
		startsAt: string | null | undefined = undefined
	): Promise<Link> {
		const body: Record<string, unknown> = {
			destination,
			remark,
			forward_utm: forwardUtm
		};
		if (expiresAt !== undefined) body.expires_at = expiresAt;
		if (startsAt !== undefined) body.starts_at = startsAt;
		return req<Link>(
			`links/${encodeURIComponent(code)}`,
			{
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			}
		);
	},

	async setDisabled(code: string, disabled: boolean): Promise<Link> {
		const action = disabled ? 'disable' : 'enable';
		return req<Link>(`links/${encodeURIComponent(code)}/${action}`, {
			// A content-type is required: SvelteKit's CSRF guard rejects
			// bodyless POSTs as cross-site form submissions.
			method: 'POST',
			headers: { 'content-type': 'application/json' }
		});
	},

	async deleteLink(code: string): Promise<void> {
		return req<void>(`links/${encodeURIComponent(code)}`, {
			method: 'DELETE'
		});
	},

	async getAnalytics(code: string, from?: string, to?: string): Promise<AnalyticsResponse> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<AnalyticsResponse>(`links/${encodeURIComponent(code)}/analytics?${q}`);
	},

	async getTimeseries(
		code: string,
		from?: string,
		to?: string
	): Promise<TimeseriesRow[]> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<TimeseriesRow[]>(`links/${encodeURIComponent(code)}/analytics/timeseries?${q}`);
	},

	async getBreakdowns(
		code: string,
		dimension: string,
		from?: string,
		to?: string,
		limit?: number
	): Promise<BreakdownResponse> {
		const q = new URLSearchParams({ dimension });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		if (limit !== undefined) q.set('limit', String(limit));
		return req<BreakdownResponse>(`links/${encodeURIComponent(code)}/analytics/breakdowns?${q}`);
	},

	async getStats(from?: string, to?: string): Promise<Stats> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<Stats>(`stats?${q}`);
	},

	async getDashboard(from?: string, to?: string): Promise<DashboardStats> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<DashboardStats>(`dashboard?${q}`);
	},

	async getStatsBreakdowns(
		dimension: string,
		from?: string,
		to?: string,
		limit = 0
	): Promise<StatsBreakdown> {
		const q = new URLSearchParams({ dimension, limit: String(limit) });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<StatsBreakdown>(`stats/breakdowns?${q}`);
	},

	async getTopLinks(
		from?: string,
		to?: string,
		metric: 'visits' | 'visitors' = 'visits',
		limit = 0
	): Promise<DashboardTopLink[]> {
		const q = new URLSearchParams({ metric, limit: String(limit) });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<DashboardTopLink[]>(`stats/top-links?${q}`);
	},

	async getTeamStats(id: string, from?: string, to?: string): Promise<Stats> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<Stats>(`teams/${id}/stats?${q}`);
	},

	async getTeamDashboard(id: string, from?: string, to?: string): Promise<DashboardStats> {
		const q = new URLSearchParams();
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<DashboardStats>(`teams/${id}/dashboard?${q}`);
	},

	async getTeamStatsBreakdowns(
		id: string,
		dimension: string,
		from?: string,
		to?: string,
		limit = 0
	): Promise<StatsBreakdown> {
		const q = new URLSearchParams({ dimension, limit: String(limit) });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<StatsBreakdown>(`teams/${id}/stats/breakdowns?${q}`);
	},

	async getTeamTopLinks(
		id: string,
		from?: string,
		to?: string,
		metric: 'visits' | 'visitors' = 'visits',
		limit = 0
	): Promise<DashboardTopLink[]> {
		const q = new URLSearchParams({ metric, limit: String(limit) });
		if (from) q.set('from', from);
		if (to) q.set('to', to);
		return req<DashboardTopLink[]>(`teams/${id}/stats/top-links?${q}`);
	},

	async login(username: string, password: string): Promise<void> {
		const res = await fetch('/api/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username, password })
		});
		if (!res.ok) throw new Error('invalid username or password');
	},

	async logout(): Promise<void> {
		await fetch('/api/logout', {
			method: 'POST',
			headers: { 'content-type': 'application/json' }
		});
	},

	async me(): Promise<User> {
		return req<User>('me');
	},

	async listUsers(): Promise<User[]> {
		return req<User[]>('users');
	},

	async createUser(input: {
		username: string;
		password?: string;
		is_admin?: boolean;
	}): Promise<{ user: User; password: string }> {
		return req<{ user: User; password: string }>('users', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		});
	},

	async deleteUser(id: number): Promise<void> {
		return req<void>(`users/${id}`, { method: 'DELETE' });
	},

	// --- Teams ---

	async listTeams(): Promise<Team[]> {
		return req<Team[]>('teams');
	},

	async createTeam(name: string): Promise<Team> {
		return req<Team>('teams', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name })
		});
	},

	async getTeam(id: string): Promise<TeamDetail> {
		return req<TeamDetail>(`teams/${id}`);
	},

	async renameTeam(id: string, name: string): Promise<TeamDetail> {
		return req<TeamDetail>(`teams/${id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name })
		});
	},

	async listTeamLinks(id: string): Promise<Link[]> {
		return req<Link[]>(`teams/${id}/links`);
	},

	async createTeamLink(
		id: string,
		input: CreateLinkInput
	): Promise<Link> {
		return req<Link>(`teams/${id}/links`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		});
	},

	async addTeamMember(id: string, username: string): Promise<TeamMember> {
		return req<TeamMember>(`teams/${id}/members`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username })
		});
	},

	async setTeamMemberRole(id: string, username: string, role: TeamRole): Promise<TeamMember> {
		return req<TeamMember>(`teams/${id}/members/${encodeURIComponent(username)}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ role })
		});
	},

	async removeTeamMember(id: string, username: string): Promise<void> {
		return req<void>(`teams/${id}/members/${encodeURIComponent(username)}`, { method: 'DELETE' });
	},

	async deleteTeam(id: string): Promise<void> {
		return req<void>(`teams/${id}`, { method: 'DELETE' });
	},

	// --- Invite codes ---

	async createInvite(id: string): Promise<InviteCode> {
		return req<InviteCode>(`teams/${id}/invites`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' }
		});
	},

	async listInvites(id: string): Promise<InviteCode[]> {
		return req<InviteCode[]>(`teams/${id}/invites`);
	},

	async revokeInvite(id: string, code: string): Promise<void> {
		return req<void>(`teams/${id}/invites/${encodeURIComponent(code)}`, { method: 'DELETE' });
	},

	async joinTeam(code: string): Promise<Team> {
		return req<Team>('teams/join', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code })
		});
	},

	// --- Profile ---

	async changePassword(currentPassword: string, newPassword: string): Promise<void> {
		return req('profile/password', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
		});
	},

	async listApiKeys(): Promise<ApiKey[]> {
		return req<ApiKey[]>('keys');
	},

	async createApiKey(name: string): Promise<{ api_key: ApiKey; secret: string }> {
		return req<{ api_key: ApiKey; secret: string }>('keys', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name })
		});
	},

	async revokeApiKey(id: number): Promise<void> {
		return req<void>(`keys/${id}`, { method: 'DELETE' });
	},

	async resetUserPassword(id: number): Promise<{ password: string }> {
		return req<{ password: string }>(`users/${id}/reset`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' }
		});
	},

	// --- Settings ---

	async getSettings(): Promise<Settings> {
		return req<Settings>('settings');
	},

	async updateCodeLength(codeLength: number): Promise<Settings> {
		return req<Settings>('settings/code-length', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code_length: codeLength })
		});
	}
};

export function daysAgo(n: number): string {
	const d = new Date();
	d.setUTCDate(d.getUTCDate() - n);
	return d.toISOString().slice(0, 10);
}
