import { type ErrorInterceptor, isFetchAPIError } from "./api";

const CONFLICT_RETRIES = 5;
const CONFLICT_DELAY = 300;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function createAuthRefreshInterceptor({
	refresh,
	onExpired,
	wait = sleep,
}: {
	refresh: () => Promise<unknown>;
	onExpired: () => void;
	wait?: (ms: number) => Promise<void>;
}): ErrorInterceptor {
	let refreshing: Promise<void> | null = null;

	const run = async () => {
		for (let attempt = 0; ; attempt += 1) {
			try {
				await refresh();
				return;
			} catch (error) {
				const conflict = isFetchAPIError(error) && error.status === 409;
				if (!conflict || attempt >= CONFLICT_RETRIES) throw error;
				await wait(CONFLICT_DELAY);
			}
		}
	};

	return async (error, retry) => {
		if (error.status !== 401 || error.config.skipAuthRefresh) throw error;
		try {
			refreshing ??= run().finally(() => {
				refreshing = null;
			});
			await refreshing;
		} catch (refreshError) {
			if (isFetchAPIError(refreshError) && refreshError.status === 401) {
				onExpired();
				throw error;
			}
			throw refreshError;
		}
		return retry();
	};
}
