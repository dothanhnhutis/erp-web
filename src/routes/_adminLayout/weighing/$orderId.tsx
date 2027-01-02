import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ScanLineIcon, SquareCheckBigIcon } from "lucide-react";
import { useState } from "react";
import { PartySummary } from "#/components/common/code-name";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { useOperationMode } from "#/features/operation-mode/queries";
import { orderStatusMap } from "#/features/production-orders/constants";
import { orderWeighingQueryOptions } from "#/features/production-orders/queries";
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import { wrongKind } from "#/features/scan/scan-button";
import {
	type ScanFeedback,
	ScannerDialog,
} from "#/features/scan/scanner-dialog";
import { useScanResolver } from "#/features/scan/use-scan-resolver";
import { issueLotRules } from "#/features/stock-docs/constants";
import { WeighLotDialog } from "#/features/weighing/components/weigh-lot-dialog";
import { WeighingMaterials } from "#/features/weighing/components/weighing-materials";
import { useWeighingMutations } from "#/features/weighing/hooks";
import { orderProblem } from "#/features/weighing/open-order";
import { countDone, weighableFor } from "#/features/weighing/progress";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatNumber } from "#/lib/format";
import { runAction } from "#/lib/run-action";

const REFRESH_MS = 20_000;

export const Route = createFileRoute("/_adminLayout/weighing/$orderId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_WEIGH"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			orderWeighingQueryOptions(params.orderId),
		),
	component: WeighOrderPage,
});

function WeighOrderPage() {
	const { orderId } = Route.useParams();
	const navigate = Route.useNavigate();
	const queryClient = useQueryClient();
	const { data: weighing } = useSuspenseQuery({
		...orderWeighingQueryOptions(orderId),
		refetchInterval: REFRESH_MS,
		refetchOnMount: "always",
	});
	const { order, open_slip: slip, materials, lines } = weighing;
	const { mode } = useOperationMode();
	const resolve = useScanResolver();
	const { close } = useWeighingMutations(orderId);
	const [scanning, setScanning] = useState(false);
	const [closing, setClosing] = useState(false);
	const weighDialog = useDialogState<ScanPrefill>();
	const { done, total } = countDone(materials);
	const blocked = orderProblem(order);
	const slipLines = lines.filter((l) => l.issue_id === slip?.id);
	const slipWeighed = slipLines.filter((l) => l.weighed_by).length;
	const waiting = [
		...new Map(
			lines
				.filter((l) => l.issue_status === "DRAFT" && l.issue_id !== slip?.id)
				.map((l) => [l.issue_id, l.issue_number]),
		),
	];

	const onScan = async (code: string): Promise<ScanFeedback | undefined> => {
		const result = await resolve(code);
		if (result.kind === "ORDER") {
			const problem = orderProblem(result.order);
			if (problem) return problem;
			if (result.order.id === orderId)
				return {
					tone: "warn",
					text: "Lệnh này đang mở rồi, quét nhãn nguyên liệu để cân",
					keepOpen: true,
				};
			await navigate({
				to: "/weighing/$orderId",
				params: { orderId: result.order.id },
			});
			return { tone: "ok", text: result.order.order_number };
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const lotId =
			result.kind === "PACKAGE" || result.kind === "LOT"
				? result.lot.id
				: undefined;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentBinId: slipLines.find((l) => !l.weighed_by && l.lot.id === lotId)
				?.bin.id,
			allowedBinTypes: ["PRESERVATION"],
			...issueLotRules("PRODUCTION", mode),
		});
		if (scan.kind !== "lot") return scan.feedback;
		if (
			slipLines.some((l) => l.substitute && !l.weighed_by && l.lot.id === lotId)
		)
			return {
				tone: "error",
				title: "Nguyên liệu thay thế",
				text: `Lô ${scan.prefill.lot.lot_code} là nguyên liệu thay thế: mở phiếu ${slip?.issue_number} và bấm "Nhập số cân" ở dòng đó`,
			};
		if (weighableFor(materials, scan.prefill.lot.item.id).length === 0)
			return {
				tone: "error",
				title: "Không có trong định mức",
				text: `Lô ${scan.prefill.lot.lot_code} không thuộc công thức của lệnh ${order.order_number}`,
			};
		weighDialog.openEdit(scan.prefill);
		return scan.feedback;
	};

	return (
		<div className="mx-auto w-full max-w-3xl space-y-4 p-4 pb-0 md:p-6 md:pb-0">
			<PageHeader
				crumb={order.order_number}
				back={{ to: "/weighing", label: "Cân nguyên liệu" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{order.order_number}</span>
						<StatusBadge status={order.status} map={orderStatusMap} />
					</span>
				}
				description={
					<PartySummary name={order.item.name} code={order.item.code}>
						Lô <span className="font-mono">{order.batch_no}</span> ·{" "}
						{formatNumber(order.planned_qty)} {order.uom_code}
					</PartySummary>
				}
			/>

			<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
				<div className="text-sm">
					<div>
						Đã cân đủ{" "}
						<b className="tabular-nums">
							{done}/{total}
						</b>{" "}
						nguyên liệu
					</div>
					<div className="text-muted-foreground">
						{slip ? (
							<>
								Đợt đang cân: phiếu{" "}
								<Link
									to="/stock-issues/$issueId"
									params={{ issueId: slip.id }}
									className="font-mono hover:underline"
								>
									{slip.issue_number}
								</Link>{" "}
								· {slipWeighed} lần cân
							</>
						) : (
							"Chưa mở đợt cân nào; lưu số cân đầu tiên sẽ tạo phiếu xuất mới."
						)}
					</div>
				</div>
				{slipWeighed > 0 && !blocked && (
					<Button variant="outline" onClick={() => setClosing(true)}>
						<SquareCheckBigIcon />
						Kết thúc đợt cân
					</Button>
				)}
			</div>

			{blocked && <WarningBox>{blocked.text}</WarningBox>}
			{waiting.length > 0 && (
				<WarningBox>
					Phiếu {waiting.map(([, number]) => number).join(", ")} đã cân xong,
					đang chờ kho ghi sổ.
				</WarningBox>
			)}

			<WeighingMaterials weighing={weighing} canUndo={!blocked} />

			{!blocked && (
				<div className="sticky bottom-0 z-10 -mx-4 border-t bg-background/95 p-3 backdrop-blur md:-mx-6">
					<Button
						size="lg"
						className="h-14 w-full text-base"
						onClick={() => setScanning(true)}
					>
						<ScanLineIcon />
						Quét nguyên liệu
					</Button>
				</div>
			)}

			<ScannerDialog
				open={scanning}
				onOpenChange={setScanning}
				title="Quét nguyên liệu"
				description="Đưa nhãn lô hoặc nhãn thùng vào khung hình."
				onScan={onScan}
			/>
			{weighDialog.target && (
				<WeighLotDialog
					key={weighDialog.key}
					open={weighDialog.open}
					onOpenChange={weighDialog.onOpenChange}
					orderId={orderId}
					scan={weighDialog.target}
					materials={weighableFor(materials, weighDialog.target.lot.item.id)}
					onSaved={(_, scanNext) => scanNext && setScanning(true)}
				/>
			)}
			<ConfirmDialog
				open={closing}
				onOpenChange={setClosing}
				title="Kết thúc đợt cân?"
				description={`Phiếu ${slip?.issue_number ?? ""} có ${slipWeighed} lần cân sẽ chuyển cho kho ghi sổ. ${done < total ? `Còn ${total - done} nguyên liệu chưa đủ: lần sau quét lại phiếu cân sẽ mở đợt mới và cân tiếp phần còn thiếu.` : "Đã cân đủ mọi nguyên liệu."}`}
				confirmLabel="Kết thúc đợt cân"
				cancelLabel="Cân tiếp"
				onConfirm={() =>
					runAction(
						() => close.mutateAsync(),
						"Đã kết thúc đợt cân, chờ kho ghi sổ",
					)
				}
			/>
		</div>
	);
}
