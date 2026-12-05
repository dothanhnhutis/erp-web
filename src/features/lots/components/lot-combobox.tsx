import { useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { Lot, LotListQuery } from "#/api/lot-api";
import type { BinType, ItemRef, LotStatus } from "#/api/stock-types";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { binTypeLabels } from "#/features/warehouse/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { lotDetailQueryOptions, lotKeys } from "../queries";

/** Lô đã chọn: đủ để hiển thị; khớp cả `Lot` của danh sách lẫn `LotSummary` + hàng của dòng phiếu */
export type LotOption = Pick<
	Lot,
	"id" | "lot_code" | "status" | "expiry_date" | "is_expired"
> & {
	item: ItemRef;
	/** Tổng tồn (đơn vị cơ sở) — chỉ có khi chọn từ danh sách */
	qty_base?: string;
};

/**
 * Chọn lô nội bộ (tìm theo mã lô, lô NCC, hàng hoá).
 * `allowedStatuses` / `rejectExpired`: hiện đủ nhưng khoá lô không được dùng (vd xuất bán chỉ lô
 * đã duyệt, còn hạn).
 */
export function LotCombobox({
	filter,
	allowedStatuses,
	rejectExpired,
	placeholder = "Tìm mã lô, hàng hoá...",
	...props
}: Pick<
	EntityComboboxProps<LotOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & {
	filter?: Pick<LotListQuery, "item_id" | "has_stock" | "status">;
	allowedStatuses?: readonly LotStatus[];
	rejectExpired?: boolean;
}) {
	return (
		<EntityCombobox<LotOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...lotKeys.all, "picker", filter ?? {}]}
			queryFn={async (q) =>
				(
					await globalServices.lot.list({
						...filter,
						q: q || undefined,
						page_size: 20,
					})
				).data.items
			}
			getId={(x) => x.id}
			getLabel={(x) => `${x.lot_code} — ${x.item.code}`}
			isItemDisabled={(x) =>
				(!!allowedStatuses && !allowedStatuses.includes(x.status)) ||
				(!!rejectExpired && x.is_expired)
			}
			contentClassName="min-w-96"
			renderItem={(x) => (
				// 3 tầng: mã lô + trạng thái / tên hàng / mã hàng · HSD · tồn
				<span className="flex w-full min-w-0 flex-col gap-0.5">
					<span className="flex items-center justify-between gap-2">
						<span className="truncate font-mono text-sm font-semibold">
							{x.lot_code}
						</span>
						<StatusBadge status={x.status} map={lotStatusMap} />
					</span>
					<span className="truncate text-sm">{x.item.name}</span>
					<span className="flex items-center gap-2 text-xs text-muted-foreground">
						<span className="font-mono">{x.item.code}</span>
						<span aria-hidden>·</span>
						<span className={x.is_expired ? "text-destructive" : undefined}>
							HSD {formatPartialDate(x.expiry_date)}
							{x.is_expired && " (hết hạn)"}
						</span>
						{x.qty_base !== undefined && (
							<span className="ml-auto font-medium text-foreground tabular-nums">
								{formatNumber(x.qty_base)} {x.item.base_uom_code}
							</span>
						)}
					</span>
				</span>
			)}
		/>
	);
}

/** Vị trí đang có tồn của lô, kèm lượng tồn (đơn vị cơ sở) */
export type LotBinOption = {
	bin: {
		id: string;
		code: string;
		name: string;
		bin_type: BinType;
		zone: { id: string; code: string };
		location: { id: string; code: string };
		is_usable: boolean;
	};
	/** `undefined` = vị trí đang lưu của dòng nhưng lô không còn tồn ở đó */
	qty_base?: string;
};

/**
 * Chọn một vị trí lô đang có tồn (lấy từ chi tiết lô). `current`: vị trí đang lưu của dòng —
 * vẫn hiện dù lô đã hết tồn ở đó. `locationId`: chỉ vị trí trong kho này. `allowedTypes`: khoá vị
 * trí sai loại (vd xuất bán chỉ lấy ở vị trí lưu trữ).
 */
export function LotBinSelect({
	id,
	lotId,
	value,
	onChange,
	current,
	locationId,
	allowedTypes,
	invalid,
	disabled,
	placeholder = "Chọn vị trí đang có hàng...",
}: {
	id: string;
	lotId: string | undefined;
	value: LotBinOption | null;
	onChange: (value: LotBinOption | null) => void;
	current?: LotBinOption["bin"];
	locationId?: string;
	allowedTypes?: readonly BinType[];
	invalid?: boolean;
	disabled?: boolean;
	placeholder?: string;
}) {
	const detail = useQuery({
		...lotDetailQueryOptions(lotId ?? ""),
		enabled: !!lotId,
	});
	const options: LotBinOption[] = (detail.data?.balances ?? [])
		.filter((b) => !locationId || b.bin.location.id === locationId)
		.map((b) => ({ bin: b.bin, qty_base: b.qty_base }));
	if (current && !options.some((o) => o.bin.id === current.id))
		options.unshift({ bin: current });
	const base = detail.data?.item.base_uom_code ?? "";
	const label = (o: LotBinOption) =>
		`${binPath(o.bin)}${o.qty_base !== undefined ? ` · tồn ${formatNumber(o.qty_base)} ${base}` : ""}`;

	return (
		<div className="space-y-1">
			<Select<string | null>
				value={value?.bin.id ?? null}
				onValueChange={(next) =>
					onChange(options.find((o) => o.bin.id === next) ?? null)
				}
				items={options.map((o) => ({ value: o.bin.id, label: label(o) }))}
				disabled={disabled || !lotId}
			>
				<SelectTrigger
					id={id}
					className="w-full"
					aria-invalid={invalid || undefined}
				>
					<SelectValue placeholder={lotId ? placeholder : "Chọn lô trước"} />
				</SelectTrigger>
				<SelectContent>
					{options.map((o) => (
						<SelectItem
							key={o.bin.id}
							value={o.bin.id}
							disabled={
								!!allowedTypes && !allowedTypes.includes(o.bin.bin_type)
							}
						>
							<span className="flex w-full items-center justify-between gap-3">
								<span className="flex min-w-0 flex-col">
									<span className="font-mono text-xs">{binPath(o.bin)}</span>
									<span className="truncate text-xs text-muted-foreground">
										{o.bin.name} · {binTypeLabels[o.bin.bin_type]}
									</span>
								</span>
								<span className="shrink-0 text-xs tabular-nums">
									{o.qty_base !== undefined
										? `${formatNumber(o.qty_base)} ${base}`
										: "hết tồn"}
								</span>
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{lotId && detail.isError && (
				<p className="text-xs text-destructive">
					{getErrorMessage(detail.error, "Không tải được tồn của lô")}
				</p>
			)}
			{lotId && detail.isSuccess && options.length === 0 && (
				<p className="text-xs text-muted-foreground">
					Lô không còn tồn ở vị trí nào
					{locationId ? " trong kho này" : ""}.
				</p>
			)}
		</div>
	);
}
