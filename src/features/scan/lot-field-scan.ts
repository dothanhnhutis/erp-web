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

const error = (text: string): LotFieldScan => ({
	kind: "error",
	feedback: { tone: "error", text },
});

/**
 * Quét trong dialog dòng (ô lô / vị trí lô): nhãn thùng / lô → chọn lô (+ vị trí nếu lô chỉ ở một
 * chỗ, + SL thùng); nhãn vị trí → chọn vị trí của lô đang chọn (lô phải còn tồn ở đó).
 */
export async function lotFieldScan(
	result: ScanResult,
	options: {
		queryClient: QueryClient;
		currentLotId?: string;
		currentBinId?: string;
		allowedBinTypes?: readonly BinType[];
		allowedStatuses?: readonly LotStatus[];
		rejectExpired?: boolean;
		/** Mặc định `true`: lô phải còn tồn (điều chỉnh tăng → `false`) */
		requireStock?: boolean;
	},
): Promise<LotFieldScan> {
	if (result.kind === "BIN") {
		if (!options.currentLotId)
			return error("Chọn hoặc quét lô trước, rồi mới quét nhãn vị trí");
		const lot = await options.queryClient.fetchQuery({
			...lotDetailQueryOptions(options.currentLotId),
			staleTime: 0,
		});
		const balance = lot.balances.find((b) => b.bin.id === result.bin.id);
		if (!balance || dec.sign(balance.qty_base) <= 0)
			return error(`Lô ${lot.lot_code} không có tồn ở vị trí ${result.code}`);
		if (
			options.allowedBinTypes &&
			!options.allowedBinTypes.includes(balance.bin.bin_type)
		)
			return error(`Vị trí ${result.code} không đúng loại cho phiếu này`);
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
		return error(`${describeScan(result)}: cần quét nhãn thùng / lô`);
	const problem = lotProblem(prefill.lot, options);
	if (problem) return error(problem);
	if (options.requireStock !== false && prefill.bins.length === 0)
		return error(`Lô ${prefill.lot.lot_code} không còn tồn ở vị trí dùng được`);
	return {
		kind: "lot",
		prefill,
		feedback: { tone: "ok", text: describeScan(result) },
	};
}
