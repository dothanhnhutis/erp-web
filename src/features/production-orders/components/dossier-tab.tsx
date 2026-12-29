import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FileArchiveIcon, FileTextIcon } from "lucide-react";
import globalServices from "#/api/global";
import type {
	DossierBatch,
	DossierMaterial,
	DossierMissing,
	ProductionDossier,
} from "#/api/production-order-api";
import { PartySummary } from "#/components/common/code-name";
import { ExportButton } from "#/components/common/export-button";
import { LoadError } from "#/components/common/load-error";
import { WarningBox } from "#/components/common/warning-box";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { usePermission } from "#/features/auth/permissions";
import { productionTypeLabels } from "#/features/boms/constants";
import { formatFileSize, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import {
	coaTarget,
	type DossierTarget,
	incompleteCount,
	invoiceTarget,
	missingLabels,
	missingSummary,
	producedBatchId,
} from "../dossier";
import { orderDossierQueryOptions } from "../queries";

const batchElementId = (orderId: string) => `ho-so-me-${orderId}`;

export function DossierTab({ orderId }: { orderId: string }) {
	const canViewReceipts = usePermission("GOODS_RECEIPT_VIEW");
	const canViewInvoices = usePermission("VENDOR_INVOICE_VIEW");
	const dossier = useQuery(orderDossierQueryOptions(orderId));

	if (dossier.isPending)
		return <Skeleton className="h-64 w-full rounded-2xl" />;
	if (!dossier.data)
		return (
			<LoadError
				error={dossier.error}
				fallback="Không tải được hồ sơ mẻ"
				onRetry={() => dossier.refetch()}
			/>
		);

	const data = dossier.data;
	const missing = missingSummary(data.batches);
	const hasMaterials = data.batches.some((b) => b.materials.length > 0);

	return (
		<div className="space-y-6">
			<Card>
				<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
					<div className="min-w-0 space-y-1.5">
						<CardTitle>Hồ sơ mẻ</CardTitle>
						<CardDescription>
							COA nhà cung cấp, giấy đánh giá lại và hoá đơn mua của mọi thứ đã
							dùng trong mẻ, gồm cả các mẻ bán thành phẩm bên trong.{" "}
							{data.file_count > 0 &&
								`Hiện có ${formatNumber(data.file_count)} file, ${formatFileSize(data.total_bytes)}.`}
						</CardDescription>
					</div>
					{canViewReceipts && canViewInvoices && (
						<ExportButton
							label="Tải hồ sơ (ZIP)"
							icon={FileArchiveIcon}
							variant="default"
							errorMessage="Không tạo được file hồ sơ"
							fallbackName={`ho-so-me_${data.order.batch_no}.zip`}
							disabled={data.file_count === 0}
							title={
								data.file_count === 0
									? "Mẻ chưa có COA hay hoá đơn nào để tải"
									: undefined
							}
							fetchFile={() =>
								globalServices.productionOrder.downloadDossier(orderId)
							}
						/>
					)}
				</CardHeader>
				{(missing.lots > 0 || !hasMaterials) && (
					<CardContent>
						{hasMaterials ? (
							<WarningBox>
								<p className="font-medium">
									{formatNumber(missing.lots)} lô còn thiếu giấy tờ
								</p>
								<p className="first-letter:uppercase">
									{[
										missing.coa > 0 && `thiếu COA: ${missing.coa}`,
										missing.invoice > 0 && `thiếu hoá đơn: ${missing.invoice}`,
									]
										.filter(Boolean)
										.join(" · ")}
									. Vẫn tải được hồ sơ; file ZIP không ghi phần còn thiếu.
								</p>
							</WarningBox>
						) : (
							<p className="py-4 text-center text-sm text-muted-foreground">
								Chưa xuất nguyên vật liệu nào cho mẻ này
							</p>
						)}
					</CardContent>
				)}
			</Card>

			{hasMaterials &&
				data.batches.map((batch) => (
					<BatchCard key={batch.order.id} dossier={data} batch={batch} />
				))}
		</div>
	);
}

function BatchCard({
	dossier,
	batch,
}: {
	dossier: ProductionDossier;
	batch: DossierBatch;
}) {
	const { order, materials } = batch;
	const isCurrent = order.id === dossier.order.id;
	const incomplete = incompleteCount(batch);
	return (
		<Card id={batchElementId(order.id)} className="scroll-mt-20">
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2">
					<span>
						Mẻ <span className="font-mono">{order.batch_no}</span>
					</span>
					{incomplete > 0 ? (
						<Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400">
							Thiếu ở {incomplete} lô
						</Badge>
					) : (
						materials.length > 0 && (
							<Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
								Đủ giấy tờ
							</Badge>
						)
					)}
					{order.used_expired_lots.length > 0 && (
						<Badge variant="destructive">
							Dùng lô hết hạn: {order.used_expired_lots.join(", ")}
						</Badge>
					)}
				</CardTitle>
				<CardDescription className="break-words">
					<PartySummary name={order.item.name} code={order.item.code}>
						{productionTypeLabels[order.production_type]} ·{" "}
						{isCurrent ? (
							"lệnh đang xem"
						) : (
							<Link
								to="/production-orders/$orderId"
								params={{ orderId: order.id }}
								search={{ tab: "dossier" }}
								className="font-mono hover:underline"
							>
								{order.order_number}
							</Link>
						)}
					</PartySummary>
				</CardDescription>
			</CardHeader>
			<CardContent>
				{materials.length === 0 ? (
					<p className="py-4 text-center text-sm text-muted-foreground">
						Chưa xuất nguyên vật liệu nào cho mẻ này
					</p>
				) : (
					<ul className="divide-y rounded-2xl border text-sm">
						{materials.map((material) => (
							<MaterialRow
								key={material.lot.id}
								material={material}
								producedBatch={producedBatchId(dossier, material)}
							/>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}

function MaterialRow({
	material,
	producedBatch,
}: {
	material: DossierMaterial;
	producedBatch: string | undefined;
}) {
	const { item, lot, vendor_lot: vendorLot, missing } = material;
	return (
		<li className="grid gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
			<div className="min-w-0">
				<div className="font-medium break-words">{item.name}</div>
				<div className="text-xs break-words text-muted-foreground">
					<span className="font-mono">{item.code}</span> ·{" "}
					{formatNumber(material.qty_base)} {material.base_uom_code}
					{material.vendor_name && ` · ${material.vendor_name}`}
				</div>
				<div className="text-xs break-words text-muted-foreground">
					Lô{" "}
					<Link
						to="/lots/$lotId"
						params={{ lotId: lot.id }}
						className="font-mono hover:underline"
					>
						{lot.lot_code}
					</Link>
					{vendorLot && (
						<>
							{" "}
							· lô NCC{" "}
							<Link
								to="/vendor-lots/$vendorLotId"
								params={{ vendorLotId: vendorLot.id }}
								className="font-mono hover:underline"
							>
								{vendorLot.vendor_lot_code}
							</Link>
						</>
					)}
				</div>
			</div>
			<div className="min-w-0 space-y-1.5">
				{material.reevaluations.map((r) => (
					<FileLine
						key={`${r.tested_on}-${r.original_name}`}
						label="Đánh giá lại"
						name={[
							`ngày ${formatPartialDate(r.tested_on)}`,
							r.new_expiry_date &&
								`hạn mới ${formatPartialDate(r.new_expiry_date)}`,
						]
							.filter(Boolean)
							.join(" · ")}
					/>
				))}
				{material.produced_by_order_id ? (
					<ProducedNote producedBatch={producedBatch} />
				) : (
					<>
						{material.coa && (
							<FileLine label="COA" name={material.coa.original_name} />
						)}
						{material.invoices.map((invoice) => (
							<FileLine
								key={`${invoice.source}-${invoice.id}`}
								label="Hoá đơn"
								name={[
									invoice.number,
									invoice.invoice_date &&
										`ngày ${formatPartialDate(invoice.invoice_date)}`,
									`${invoice.files.length} file`,
								]
									.filter(Boolean)
									.join(" · ")}
							/>
						))}
						{missing.map((kind) => (
							<MissingLine key={kind} kind={kind} material={material} />
						))}
					</>
				)}
			</div>
		</li>
	);
}

function ProducedNote({
	producedBatch,
}: {
	producedBatch: string | undefined;
}) {
	return (
		<p className="text-xs text-muted-foreground">
			Công ty tự sản xuất.{" "}
			{producedBatch && (
				<button
					type="button"
					className="underline underline-offset-4 hover:text-foreground"
					onClick={() =>
						document
							.getElementById(batchElementId(producedBatch))
							?.scrollIntoView({ behavior: "smooth" })
					}
				>
					Xem giấy tờ của mẻ này
				</button>
			)}
		</p>
	);
}

function FileLine({ label, name }: { label: string; name: string }) {
	return (
		<div className="flex min-w-0 items-start gap-2 text-xs">
			<FileTextIcon className="mt-px size-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
			<span className="min-w-0 break-words">
				<span className="font-medium">{label}:</span> {name}
			</span>
		</div>
	);
}

function MissingLine({
	kind,
	material,
}: {
	kind: DossierMissing;
	material: DossierMaterial;
}) {
	const canViewReceipts = usePermission("GOODS_RECEIPT_VIEW");
	const target =
		kind === "COA"
			? coaTarget(material)
			: invoiceTarget(material, canViewReceipts);
	return (
		<div className="flex flex-wrap items-center gap-2 text-xs">
			<Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400">
				{missingLabels[kind]}
			</Badge>
			<TargetLink target={target} />
		</div>
	);
}

const linkClass = "underline underline-offset-4 hover:text-foreground";

function TargetLink({ target }: { target: DossierTarget }) {
	switch (target.kind) {
		case "vendor-lot":
			return (
				<Link
					to="/vendor-lots/$vendorLotId"
					params={{ vendorLotId: target.id }}
					className={linkClass}
				>
					Mở lô NCC để tải COA lên
				</Link>
			);
		case "goods-receipt":
			return (
				<Link
					to="/goods-receipts/$grId"
					params={{ grId: target.id }}
					className={linkClass}
				>
					Mở phiếu nhập để gắn hoá đơn
				</Link>
			);
		case "lot":
			return (
				<Link
					to="/lots/$lotId"
					params={{ lotId: target.id }}
					className={linkClass}
				>
					Mở lô hàng, xem chứng từ nguồn
				</Link>
			);
	}
}
