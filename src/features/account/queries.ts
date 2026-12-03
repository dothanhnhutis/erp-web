import { queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";

export const accountKeys = {
	all: ["account"] as const,
	sessions: () => [...accountKeys.all, "sessions"] as const,
};

export const mySessionsQueryOptions = queryOptions({
	queryKey: accountKeys.sessions(),
	queryFn: async () => (await globalServices.user.mySessions()).data,
});
