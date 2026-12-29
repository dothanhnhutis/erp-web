import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";
import globalServices from "#/api/global";
import type { Lot } from "#/api/lot-api";
import { AttachmentCard } from "#/components/common/attachment-card";
import { CodeName, PartySummary } from "#/components/common/code-name";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { InfoItem } from "#/components/common/info-item";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { lotsListQueryOptions } from "#/features/lots/queries";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { VendorLotDialog } from "#/features/vendor-lots/components/vendor-lot-dialog";
import { useVendorLotMutations } from "#/features/vendor-lots/hooks";
import { vendorLotQueryOptions } from "#/features/vendor-lots/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

const COA_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const COA_MAX_BYTES = 20 * 1024 * 1024;

export const Route = createFileRoute("/_adminLayout/vendor-lots/$vendorLotId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			vendorLotQueryOptions(params.vendorLotId),
		),
	component: VendorLotDetailPage,
});

const col = createDataTableColumns<Lot>();
const lotColumns = col.columns([
	col.accessor("lot_code", {
		header: "Mã lô",
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("status", {
		header: "Trạng thái",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={lotStatusMap} />
		),
	}),
	col.accessor("qty_base", {
		header: "Tồn",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: lot } }) =>
			`${formatNumber(lot.qty_base)} ${lot.item.base_uom_code}`,
	}),
	col.accessor("received_at", {
		header: "Ngày nhận",
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
]);

function VendorLotDetailPage() {
	const { vendorLotId } = Route.useParams();
	const navigate = useNavigate();
	const { data: vendorLot } = useSuspenseQuery(
		vendorLotQueryOptions(vendorLotId),
	);
	const canEdit = usePermission("LOT_UPDATE");
	const dialog = useDialogState<never>();
	const { uploadCoa, deleteCoa, remove } = useVendorLotMutations(vendorLotId);
	const lots = useQuery(
		lotsListQueryOptions({ vendor_lot_id: vendorLotId, page_size: 50 }),
	);

	return (
		<div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={vendorLot.vendor_lot_code}
				back={{ to: "/vendor-lots", label: "Lô nhà cung cấp" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{vendorLot.vendor_lot_code}</span>
						{vendorLot.is_expired && (
							<Badge variant="destructive">Hết hạn</Badge>
						)}
					</span>
				}
				description={
					<PartySummary name={vendorLot.item.name} code={vendorLot.item.code} />
				}
				actions={
					canEdit && (
						<>
							<DeleteAction
								variant="outline"
								label="Xoá lô NCC"
								title={`Xoá lô NCC ${vendorLot.vendor_lot_code}?`}
								description="Xoá kèm COA. Lô NCC đã dùng cho lô hàng / phiếu kho không xoá được."
								disabledReason={
									vendorLot.lot_count > 0
										? `Đang gắn với ${vendorLot.lot_count} lô nội bộ`
										: undefined
								}
								successMessage="Đã xoá lô NCC"
								onDelete={() => remove.mutateAsync()}
								onDeleted={() =>
									navigate({ to: "/vendor-lots", replace: true })
								}
							/>
							<Button onClick={dialog.openCreate}>
								<PencilIcon />
								Sửa
							</Button>
						</>
					)
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
				<div className="min-w-0 space-y-6">
					<Card>
						<CardHeader>
							<CardTitle>Thông tin lô NCC</CardTitle>
						</CardHeader>
						<CardContent>
							<dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
								<InfoItem label="Hàng hoá">
									<CodeName
										name={vendorLot.item.name}
										code={vendorLot.item.code}
									/>
								</InfoItem>
								<InfoItem label="Nhà cung cấp">
									<CodeName
										name={vendorLot.vendor?.name ?? "Không có (mua lẻ)"}
										code={vendorLot.vendor?.code}
									/>
								</InfoItem>
								<InfoItem label="Tên trên COA">
									{vendorLot.coa_name ?? (
										<span className="text-muted-foreground">Chưa nhập</span>
									)}
								</InfoItem>
								<InfoItem label="Nhà sản xuất">
									{vendorLot.manufacturer ?? "—"}
								</InfoItem>
								<InfoItem label="Xuất xứ">{vendorLot.origin ?? "—"}</InfoItem>
								<InfoItem label="Ngày sản xuất">
									{formatPartialDate(vendorLot.mfg_date)}
								</InfoItem>
								<InfoItem label="Hạn dùng">
									<span
										className={
											vendorLot.is_expired
												? "font-medium text-destructive"
												: undefined
										}
									>
										{formatPartialDate(vendorLot.expiry_date)}
									</span>
								</InfoItem>
								<InfoItem label="Ngày khai báo">
									{formatDateTime(vendorLot.created_at)}
								</InfoItem>
								{vendorLot.notes && (
									<InfoItem label="Ghi chú" className="sm:col-span-2">
										<span className="whitespace-pre-line">
											{vendorLot.notes}
										</span>
									</InfoItem>
								)}
							</dl>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle>Lô nội bộ</CardTitle>
							<CardDescription>
								Các lô trong kho đang gắn lô NCC này (HSD / COA lấy theo lô
								NCC).
							</CardDescription>
						</CardHeader>
						<CardContent>
							<DataTable
								columns={lotColumns}
								data={lots.data?.items}
								getRowId={(lot) => lot.id}
								isLoading={lots.isPending}
								error={lots.error}
								onRetry={() => lots.refetch()}
								rowLink={(lot) => ({
									to: "/lots/$lotId",
									params: { lotId: lot.id },
								})}
								emptyMessage="Chưa có lô nào gắn lô NCC này."
							/>
						</CardContent>
					</Card>
				</div>

				<div className="space-y-6">
					<AttachmentCard
						title="COA"
						description="Phiếu kiểm nghiệm của lô (PDF hoặc ảnh JPG, PNG, WebP, tối đa 20 MB). Hàng quản lý theo lô cần COA trước khi duyệt QC."
						file={vendorLot.coa}
						accept={COA_TYPES}
						acceptLabel="PDF, JPG, PNG, WebP"
						maxBytes={COA_MAX_BYTES}
						canEdit={canEdit}
						onUpload={(file) => uploadCoa.mutateAsync(file)}
						onDownload={() => globalServices.vendorLot.downloadCoa(vendorLotId)}
						onRemove={() => deleteCoa.mutateAsync()}
						removeTitle="Gỡ COA của lô NCC?"
					/>
				</div>
			</div>

			<VendorLotDialog
				key={`${dialog.key}-${vendorLot.updated_at}`}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				vendorLot={vendorLot}
			/>
		</div>
	);
}
