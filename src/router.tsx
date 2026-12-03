import { QueryClient } from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { isFetchAPIError } from "./api/api";
import { NotFound } from "./components/not-found";
import { RouteError } from "./components/route-error";
import { routeTree } from "./routeTree.gen";

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			// Lỗi 4xx (thiếu quyền, không tồn tại, sai tham số...) thử lại cũng vô ích.
			// Chỉ thử lại lỗi mạng / 5xx, tối đa 2 lần.
			retry: (failureCount, error) => {
				const status = isFetchAPIError(error) ? error.status : undefined;
				if (status !== undefined && status < 500) return false;
				return failureCount < 2;
			},
		},
	},
});

export function getRouter() {
	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
		context: { queryClient },
		defaultErrorComponent: RouteError,
		defaultNotFoundComponent: NotFound,
	});

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
