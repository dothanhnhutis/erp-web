import type { Lot, LotPending, LotTestStatus } from "#/api/lot-api";
import type { OperationMode } from "#/api/operation-mode-api";
import type { FilterOption } from "#/components/common/filter-select";
import type { StatusTone } from "#/components/common/status-badge";
import { lotStatusMap } from "#/features/stock-docs/constants";

export const LOT_PENDINGS = [
	"MISSING_COA",
	"UNTESTED",
	"EXPIRED_IN_USE",
	"SALE_BLOCKED",
	"WAREHOUSE_ACCEPTED",
] as const satisfies readonly LotPending[];

export const lotPendingLabels: Record<LotPending, string> = {
	MISSING_COA: "Nợ COA",
	UNTESTED: "Chờ kiểm nghiệm",
	EXPIRED_IN_USE: "Hết hạn đã đưa vào sản xuất",
	SALE_BLOCKED: "Chưa được bán",
	WAREHOUSE_ACCEPTED: "Kho tiếp nhận, chưa qua QC",
};

export const lotPendingOptions: FilterOption<LotPending>[] = LOT_PENDINGS.map(
	(value) => ({ value, label: lotPendingLabels[value] }),
);

export const lotTestLabels: Record<
	LotTestStatus,
	{ label: string; tone: StatusTone }
> = {
	PENDING: { label: "Chờ kiểm nghiệm", tone: "warning" },
	PASS: { label: "Đạt kiểm nghiệm", tone: "success" },
	FAIL: { label: "Không đạt kiểm nghiệm", tone: "danger" },
};

export const lotStatusView = (
	lot: Pick<Lot, "status" | "release_basis">,
): { label: string; tone: StatusTone } =>
	lot.status === "RELEASED" && lot.release_basis === "WAREHOUSE"
		? { label: "Kho tiếp nhận", tone: "success" }
		: lotStatusMap[lot.status];

export type LotFlag = { key: string; label: string; tone: StatusTone };

export function lotFlags(
	lot: Pick<
		Lot,
		| "status"
		| "missing_coa"
		| "test_status"
		| "open_expired_input"
		| "sale_blocked"
	>,
): LotFlag[] {
	const flags: LotFlag[] = [];
	if (lot.missing_coa)
		flags.push({ key: "coa", label: "Nợ COA", tone: "warning" });
	if (lot.test_status)
		flags.push({ key: "test", ...lotTestLabels[lot.test_status] });
	if (lot.status === "REJECTED") return flags;
	if (lot.sale_blocked)
		flags.push({ key: "sale", label: "Chưa được bán", tone: "danger" });
	else if (lot.open_expired_input)
		flags.push({
			key: "expired_input",
			label: "Có dùng lô hết hạn",
			tone: "warning",
		});
	return flags;
}

export const needsTestResult = (
	lot: Pick<Lot, "status" | "production_order_id"> & {
		item: Pick<Lot["item"], "item_type">;
	},
) =>
	lot.status !== "REJECTED" &&
	(!!lot.production_order_id || lot.item.item_type === "FINISHED_GOOD");

export function releaseWarning(
	lot: Pick<Lot, "is_expired" | "source" | "vendor_lot">,
	lotManaged: boolean | undefined,
	mode: OperationMode | undefined,
) {
	if (lot.is_expired)
		return "Lô đã hết hạn — dùng “Đánh giá lại” để gia hạn hoặc loại lô.";
	if (!lotManaged || lot.source?.kind === "PRODUCTION_RECEIPT") return;
	if (!lot.vendor_lot)
		return mode === "BASIC"
			? "Hàng quản lý theo lô: cần gắn lô NCC trước khi duyệt."
			: "Hàng quản lý theo lô: cần gắn lô NCC (kèm COA) trước khi duyệt.";
	if (!lot.vendor_lot.has_coa && mode !== "BASIC")
		return "Lô NCC chưa có COA: tải COA lên trước khi duyệt.";
}
