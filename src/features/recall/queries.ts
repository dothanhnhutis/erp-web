import { queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import { lotKeys } from "#/features/lots/queries";
import { marketLotKeys } from "#/features/market-lots/queries";

export const lotRecallQueryOptions = (lotId: string) =>
	queryOptions({
		queryKey: [...lotKeys.detail(lotId), "recall"],
		queryFn: async () => (await globalServices.lot.recall(lotId)).data,
	});

export const marketLotRecallQueryOptions = (code: string, itemId?: string) =>
	queryOptions({
		queryKey: [...marketLotKeys.detail(code, itemId), "recall"],
		queryFn: async () =>
			(await globalServices.marketLot.recall(code, itemId)).data,
	});
