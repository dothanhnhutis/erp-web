import { useQuery } from "@tanstack/react-query";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import type {
	Equipment,
	EquipmentLog,
	EquipmentLogListQuery,
} from "#/api/equipment-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { testResultMap } from "#/features/quality/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime, userName } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { runAction } from "#/lib/run-action";
import { logKindLabels, logKindOptions } from "../constants";
import { useEquipmentLogs } from "../hooks";
import { equipmentLogsQueryOptions } from "../queries";
import { EquipmentLogDialog } from "./equipment-log-dialog";

const col = createDataTableColumns<EquipmentLog>();

const columns = (onCheck: ((log: EquipmentLog) => void) | null, me?: string) =>
	col.columns([
		col.accessor("performed_at", {
			header: "Thời điểm",
			meta: { className: "whitespace-nowrap" },
			cell: ({ getValue }) => formatDateTime(getValue()),
		}),
		col.accessor("kind", {
			header: "Việc",
			cell: ({ getValue }) => logKindLabels[getValue()],
			meta: { className: "whitespace-normal" },
		}),
		col.accessor("details", {
			header: "Nội dung",
			meta: { className: "whitespace-normal" },
			cell: ({ row: { original: l } }) => (
				<>
					<div className="whitespace-pre-line">{l.details}</div>
					<div className="text-xs text-muted-foreground">
						{[
							l.reading && `Số đo: ${l.reading}`,
							l.next_due_on && `Hạn tới: ${formatPartialDate(l.next_due_on)}`,
						]
							.filter(Boolean)
							.join(" · ")}
					</div>
				</>
			),
		}),
		col.accessor("passed", {
			header: "Kết quả",
			cell: ({ getValue }) => (
				<StatusBadge
					status={getValue() ? "PASS" : "FAIL"}
					map={testResultMap}
				/>
			),
		}),
		col.display({
			id: "created",
			header: "Người làm",
			cell: ({ row: { original: l } }) => userName(l.created.by),
		}),
		col.display({
			id: "checked",
			header: "Người kiểm",
			cell: ({ row: { original: l } }) =>
				l.checked ? (
					userName(l.checked.by)
				) : onCheck ? (
					<Button
						size="sm"
						variant="outline"
						disabled={l.created.by.id === me}
						title={
							l.created.by.id === me
								? "Người kiểm phải khác người làm"
								: undefined
						}
						onClick={() => onCheck(l)}
					>
						<CheckIcon />
						Kiểm
					</Button>
				) : (
					<span className="text-muted-foreground">Chưa kiểm</span>
				),
		}),
	]);

export function EquipmentLogsCard({ equipment }: { equipment: Equipment }) {
	const canLog = usePermission(["LOT_QC", "PRODUCTION_ORDER_UPDATE"]);
	const { data: me } = useQuery(authQueryOptions);
	const [query, setQuery] = useState<EquipmentLogListQuery>({});
	const [checking, setChecking] = useState<EquipmentLog | null>(null);
	const logs = useQuery(equipmentLogsQueryOptions(equipment.id, query));
	const { check } = useEquipmentLogs(equipment.id);
	const dialog = useDialogState<never>();
	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>Nhật ký</CardTitle>
					<CardDescription>
						Vệ sinh, theo dõi, hiệu chuẩn, bảo trì, sửa chữa. Người khác kiểm
						lại từng dòng.
					</CardDescription>
				</div>
				{canLog && (
					<Button onClick={dialog.openCreate}>
						<PlusIcon />
						Ghi nhật ký
					</Button>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				<FilterSelect
					value={query.kind}
					onChange={(kind) => setQuery((q) => ({ ...q, kind, page: 1 }))}
					options={logKindOptions}
					allLabel="Mọi việc"
				/>
				<DataTable
					mobileCards
					columns={columns(canLog ? setChecking : null, me?.id)}
					data={logs.data?.items}
					getRowId={(l) => l.id}
					isLoading={logs.isPending}
					isFetching={logs.isFetching}
					error={logs.error}
					onRetry={() => logs.refetch()}
					pagination={logs.data?.pagination}
					onPageChange={(page) => setQuery((q) => ({ ...q, page }))}
					onPageSizeChange={(page_size) =>
						setQuery((q) => ({ ...q, page_size, page: 1 }))
					}
					emptyMessage="Chưa có dòng nhật ký nào"
				/>
			</CardContent>
			<EquipmentLogDialog
				key={dialog.key}
				equipment={equipment}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
			<ConfirmDialog
				open={!!checking}
				onOpenChange={(open) => !open && setChecking(null)}
				title="Xác nhận đã kiểm dòng này?"
				description={
					checking
						? `${logKindLabels[checking.kind]}, ${formatDateTime(checking.performed_at)}: ${checking.details}. Tên bạn được ghi là người kiểm.`
						: ""
				}
				confirmLabel="Đã kiểm"
				onConfirm={() =>
					runAction(
						() => check.mutateAsync(checking?.id ?? ""),
						"Đã ghi người kiểm",
					)
				}
			/>
		</Card>
	);
}
