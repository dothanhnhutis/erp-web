import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";
import { InfoCard } from "#/components/common/info-list";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { EquipmentDialog } from "#/features/equipment/components/equipment-dialog";
import { EquipmentLogsCard } from "#/features/equipment/components/equipment-logs-card";
import {
	equipmentKindLabels,
	equipmentNotice,
	equipmentState,
	equipmentStateMap,
} from "#/features/equipment/constants";
import { equipmentQueryOptions } from "#/features/equipment/queries";
import { QualityFilesCard } from "#/features/quality/components/quality-files-card";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime, todayVN } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

export const Route = createFileRoute("/_adminLayout/equipment/$equipmentId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, [
			"STOCK_VIEW",
			"PRODUCTION_ORDER_VIEW",
		]),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			equipmentQueryOptions(params.equipmentId),
		),
	component: EquipmentDetailPage,
});

const cycle = (days: number | null, due: string | null) =>
	days && `Mỗi ${days} ngày · hạn tới ${formatPartialDate(due)}`;

function EquipmentDetailPage() {
	const { equipmentId } = Route.useParams();
	const { data: e } = useSuspenseQuery(equipmentQueryOptions(equipmentId));
	const canManage = usePermission("LOT_QC");
	const canViewStock = usePermission("STOCK_VIEW");
	const dialog = useDialogState<never>();
	const notice = equipmentNotice(e, todayVN());
	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={e.code}
				back={{ to: "/equipment", label: "Thiết bị, phòng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{e.code}</span>
						<StatusBadge status={equipmentState(e)} map={equipmentStateMap} />
					</span>
				}
				description={e.name}
				actions={
					canManage && (
						<Button variant="outline" onClick={dialog.openCreate}>
							<PencilIcon />
							Sửa
						</Button>
					)
				}
			/>
			{notice && <WarningBox>{notice}</WarningBox>}
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<InfoCard
						title="Thông tin"
						items={[
							{ label: "Loại", value: equipmentKindLabels[e.kind] },
							{ label: "Nơi đặt", value: e.location },
							{ label: "Hãng, model", value: e.model },
							{ label: "Số máy", value: e.serial_no },
							{
								label: "Hiệu chuẩn",
								value: cycle(e.calibration_days, e.calibration_due_on),
							},
							{
								label: "Bảo trì",
								value: cycle(e.maintenance_days, e.maintenance_due_on),
							},
							{
								label: "Vệ sinh gần nhất",
								value: formatDateTime(e.last_cleaned_at),
							},
							{ label: "Giới hạn cho phép", value: e.limits, wide: true },
							{ label: "Ghi chú", value: e.notes, wide: true },
						]}
					/>
					<EquipmentLogsCard equipment={e} />
				</div>
				{canViewStock && (
					<div>
						<QualityFilesCard
							doc="EQUIPMENT"
							id={e.id}
							canAttach={canManage}
							description="Giấy hiệu chuẩn, hướng dẫn sử dụng... Đính kèm rồi thì giữ lại."
						/>
					</div>
				)}
			</div>
			<EquipmentDialog
				key={dialog.key}
				equipment={e}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
		</div>
	);
}
