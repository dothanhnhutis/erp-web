import type { QueryClient } from "@tanstack/react-query";
import type { ScanResult } from "#/api/lot-api";
import type { BinType, LotStatus } from "#/api/stock-types";
import type { LotBinOption } from "#/features/lots/components/lot-combobox";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { dec } from "#/lib/decimal";
import {
	describeScan,
	lotProblem,
	prefillFromScan,
	type ScanPrefill,
} from "./prefill";
import type { ScanFeedback } from "./scanner-dialog";

export type LotFieldScan =
	| { kind: "lot"; prefill: ScanPrefill; feedback: ScanFeedback }
	| { kind: "bin"; from: LotBinOption; feedback: ScanFeedback }
	| { kind: "error"; feedback: ScanFeedback };

const error = (title: string, text: string): LotFieldScan => ({
	kind: "error",
	feedback: { tone: "error", title, text },
});

export async function lotFieldScan(
	result: ScanResult,
	options: {
		queryClient: QueryClient;
		currentLotId?: string;
		currentBinId?: string;
		allowedBinTypes?: readonly BinType[];
		allowedStatuses?: readonly LotStatus[];
		rejectExpired?: boolean;
		rejectSaleBlocked?: boolean;
		requireStock?: boolean;
	},
): Promise<LotFieldScan> {
	if (result.kind === "BIN") {
		if (!options.currentLotId)
			return error(
				"Chưa có lô",
				"Chọn hoặc quét lô trước, rồi mới quét nhãn vị trí",
			);
		const lot = await options.queryClient.fetchQuery({
			...lotDetailQueryOptions(options.currentLotId),
			staleTime: 0,
		});
		const balance = lot.balances.find((b) => b.bin.id === result.bin.id);
		if (!balance || dec.sign(balance.qty_base) <= 0)
			return error(
				"Vị trí này không có hàng",
				`Lô ${lot.lot_code} không có tồn ở vị trí ${result.code}`,
			);
		if (
			options.allowedBinTypes &&
			!options.allowedBinTypes.includes(balance.bin.bin_type)
		)
			return error(
				"Vị trí không dùng được",
				`Vị trí ${result.code} không đúng loại cho phiếu này`,
			);
		return {
			kind: "bin",
			from: { bin: balance.bin, qty_base: balance.qty_base },
			feedback: { tone: "ok", text: describeScan(result) },
		};
	}
	const prefill = prefillFromScan(result, {
		allowedBinTypes: options.allowedBinTypes,
		preferBinId: options.currentBinId,
	});
	if (!prefill)
		return error(
			"Nhãn không đúng loại",
			`${describeScan(result)}: cần quét nhãn thùng / lô`,
		);
	const problem = lotProblem(prefill.lot, options);
	if (problem) return error("Lô không dùng được", problem);
	if (options.requireStock !== false && prefill.bins.length === 0)
		return error(
			"Lô không còn hàng",
			`Lô ${prefill.lot.lot_code} không còn tồn ở vị trí dùng được`,
		);
	return {
		kind: "lot",
		prefill,
		feedback: { tone: "ok", text: describeScan(result) },
	};
}
