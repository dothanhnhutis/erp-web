import { useQueries, useQuery } from "@tanstack/react-query";
import { TriangleAlertIcon } from "lucide-react";
import { useMemo } from "react";
import globalServices from "#/api/global";
import type { BinType } from "#/api/stock-types";
import type { Location, ZoneType } from "#/api/warehouse-api";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Skeleton } from "#/components/ui/skeleton";
import { poDetailQueryOptions } from "#/features/purchase-orders/queries";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { warehouseKeys } from "#/features/warehouse/queries";
import { getErrorMessage } from "#/lib/form-errors";
import {
	pendingLinesByZone,
	type ReceivingNeed,
	receivingBinNames,
	receivingPlan,
} from "../receiving-plan";

export type ReceivingBins = Partial<Record<ZoneType, BinOption | null>>;

const binPath = (b: {
	location: { code: string };
	zone: { code: string };
	code: string;
}) => `${b.location.code}/${b.zone.code}/${b.code}`;

export function useReceivingPlan(
	poIds: string[],
	location: Location | null,
	binType: BinType,
) {
	const orders = useQueries({
		queries: poIds.map((id) => poDetailQueryOptions(id)),
	});
	const locationId = location?.id;
	const zones = useQuery({
		queryKey: [...warehouseKeys.zones(), "receiving", locationId],
		queryFn: async () =>
			(
				await globalServices.warehouse.listZones({
					location_id: locationId,
					usable: true,
					page_size: 100,
				})
			).data.items,
		enabled: !!locationId,
	});
	const bins = useQuery({
		queryKey: [...warehouseKeys.bins(), "receiving", locationId, binType],
		queryFn: async () =>
			(
				await globalServices.warehouse.listBins({
					location_id: locationId,
					bin_type: binType,
					usable: true,
					page_size: 100,
				})
			).data.items,
		enabled: !!locationId,
	});

	const ordersReady = orders.every((o) => o.data);
	const orderData = orders.map((o) => o.data);
	const error =
		orders.find((o) => o.error)?.error ?? zones.error ?? bins.error ?? null;
	// biome-ignore lint/correctness/useExhaustiveDependencies: orderData đổi mỗi render; theo dõi từng PO qua dataUpdatedAt
	const needs = useMemo<ReceivingNeed[] | null>(() => {
		if (!location || !ordersReady || !zones.data || !bins.data) return null;
		const pending = pendingLinesByZone(
			orderData.filter((o) => o !== undefined),
		);
		return receivingPlan(
			pending,
			location.code,
			zones.data,
			bins.data,
			binType,
		);
	}, [
		location,
		ordersReady,
		zones.data,
		bins.data,
		binType,
		orders.map((o) => o.dataUpdatedAt).join(),
	]);

	return {
		needs,
		binType,
		loading: !!location && !needs && !error,
		error,
		problems: needs?.filter((n) => n.problem) ?? [],
	};
}

export function ReceivingBinsField({
	location,
	plan,
	value,
	onChange,
}: {
	location: Location;
	plan: ReturnType<typeof useReceivingPlan>;
	value: ReceivingBins;
	onChange: (next: ReceivingBins) => void;
}) {
	if (plan.error)
		return (
			<p className="text-sm text-destructive">
				{getErrorMessage(plan.error, "Không tải được dòng PO / vị trí của kho")}
			</p>
		);
	if (plan.loading || !plan.needs) return <Skeleton className="h-20 w-full" />;
	if (plan.needs.length === 0) return null;

	return (
		<div className="space-y-4">
			{plan.problems.length > 0 && (
				<div
					role="alert"
					className="flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
				>
					<TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
					<div className="space-y-2">
						<p className="font-medium">
							Có hàng chưa có chỗ nhận trong kho {location.code}. Chọn kho khác
							hoặc tạo khu vực / {receivingBinNames[plan.binType]} trong Kho bãi
							trước khi tạo phiếu.
						</p>
						<ul className="list-disc space-y-1 pl-4">
							{plan.problems.map((n) => (
								<li key={n.zoneType}>
									{n.problem}:{" "}
									{n.lines
										.map(
											(l) => `${l.itemCode} (${l.poNumber} dòng ${l.lineNo})`,
										)
										.join(", ")}
								</li>
							))}
						</ul>
					</div>
				</div>
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				{plan.needs
					.filter((n) => !n.problem)
					.map((n) => (
						<Field key={n.zoneType}>
							<FieldLabel htmlFor={`receiving-${n.zoneType}`}>
								Vị trí nhận — {n.label}
							</FieldLabel>
							<BinCombobox
								id={`receiving-${n.zoneType}`}
								value={value[n.zoneType] ?? null}
								onChange={(bin) => onChange({ ...value, [n.zoneType]: bin })}
								locationId={location.id}
								allowedTypes={[plan.binType]}
								itemType={n.zoneType}
								clearable
								placeholder={
									n.defaultBin
										? `Mặc định: ${binPath(n.defaultBin)}`
										: `Chọn ${receivingBinNames[plan.binType]}...`
								}
							/>
							<FieldDescription>
								{n.lines.length} dòng:{" "}
								{[...new Set(n.lines.map((l) => l.itemCode))].join(", ")}
							</FieldDescription>
						</Field>
					))}
			</div>
		</div>
	);
}
