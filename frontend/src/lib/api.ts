export const API_URL: string = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

const TOKEN_KEY = 'gisna-access-token';
const REFRESH_TOKEN_KEY = 'gisna-refresh-token';

export class ApiError extends Error {
	constructor(message: string, readonly status: number) {
		super(message);
		this.name = 'ApiError';
	}
}

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY);
export const setAccessToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);
export const setRefreshToken = (token: string) => localStorage.setItem(REFRESH_TOKEN_KEY, token);
export const clearAccessToken = () => {
	localStorage.removeItem(TOKEN_KEY);
	localStorage.removeItem(REFRESH_TOKEN_KEY);
};

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
	const refreshToken = getRefreshToken();
	if (!refreshToken) return false;
	if (!refreshInFlight) {
		refreshInFlight = fetch(`${API_URL}/api/auth/refresh`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ refresh_token: refreshToken }),
		}).then(async (response) => {
			if (!response.ok) {
				clearAccessToken();
				return false;
			}
			const tokens = await response.json() as { access_token?: string; refresh_token?: string };
			if (!tokens.access_token || !tokens.refresh_token) {
				clearAccessToken();
				return false;
			}
			setAccessToken(tokens.access_token);
			setRefreshToken(tokens.refresh_token);
			return true;
		}).catch(() => false).finally(() => { refreshInFlight = null; });
	}
	return refreshInFlight;
}

export async function api<T>(path: string, init: RequestInit = {}, allowRefresh = true): Promise<T> {
	const headers = new Headers(init.headers);
	if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
	const token = getAccessToken();
	if (token) headers.set('Authorization', `Bearer ${token}`);

	let response: Response;
	try {
		response = await fetch(`${API_URL}${path}`, { ...init, headers });
	} catch {
		throw new ApiError('API GISNA injoignable. Vérifiez que le backend est démarré.', 0);
	}

	if (response.status === 401 && allowRefresh && getRefreshToken() && !path.startsWith('/api/auth/')) {
		const refreshed = await refreshSession();
		if (refreshed) return api<T>(path, init, false);
	}

	const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
	if (!response.ok) {
		const detail = typeof payload?.detail === 'string' ? payload.detail : `Erreur API (${response.status})`;
		throw new ApiError(detail, response.status);
	}
	return payload as T;
}

export const apiGet = <T,>(path: string) => api<T>(path);
export const apiPost = <T,>(path: string, body: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const apiPatch = <T,>(path: string, body: unknown) => api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const apiDelete = <T,>(path: string) => api<T>(path, { method: 'DELETE' });

export async function uploadPrivateFile(file: File, purpose: string): Promise<string> {
	const presign = await apiPost<{ upload_id: string; object_key: string; upload_url: string }>('/api/uploads/presign', {
		filename: file.name,
		content_type: file.type,
		size_bytes: file.size,
		purpose,
	});
	const form = new FormData();
	form.append('file', file);
	const token = getAccessToken();
	let response: Response;
	try {
		response = await fetch(`${API_URL}${presign.upload_url}`, {
			method: 'PUT',
			headers: token ? { Authorization: `Bearer ${token}` } : undefined,
			body: form,
		});
	} catch {
		throw new ApiError('Le téléversement du fichier a échoué. Vérifiez la connexion au backend.', 0);
	}
	if (!response.ok) {
		const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
		const detail = typeof payload?.detail === 'string' ? payload.detail : `Erreur de téléversement (${response.status})`;
		throw new ApiError(detail, response.status);
	}
	await apiPost(`/api/uploads/${presign.upload_id}/complete`, {});
	return presign.object_key;
}
