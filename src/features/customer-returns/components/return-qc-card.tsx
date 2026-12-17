import { Link } from "@tanstack/react-router";
import { ArrowRightLeftIcon, CheckIcon, XIcon } from "lucide-react";
import { useState } from "react";
import type {
	CustomerReturnDetail,
	CustomerReturnLine,
	DecideReturnLineInput,
} from "#/api/customer-return-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { binPath, LotLink } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { useRunStockAction } from "#/features/stock-docs/use-run-stock-action";
import { formatNumber } from "#/lib/format";
import { useReturnMutations } from "../hooks";

type Deciding = {
	line: CustomerReturnLine;
	decision: DecideReturnLineInput["decision"];
};

export function ReturnQcCard({ ret }: { ret: CustomerReturnDetail }) {
	const canDecide = usePermission("LOT_QC");
	const canTransfer = usePermission("STOCK_TRANSFER_CREATE");
	const { decide } = useReturnMutations(ret.id);
	const run = useRunStockAction();
	const [deciding, setDeciding] = useState<Deciding | null>(null);
	const [open, setOpen] = useState(false);

	if (ret.status !== "POSTED") return null;
	const pending = ret.lines.filter((l) => l.decision === "PENDING");
	const accepted = [
		...new Set(
			ret.lines.filter((l) => l.decision === "ACCEPTED").map((l) => l.lot.id),
		),
	];
	if (pending.length === 0 && (accepted.length === 0 || !canTransfer))
		return null;

	const ask = (line: CustomerReturnLine, decision: Deciding["decision"]) => {
		setDeciding({ line, decision });
		setOpen(true);
	};
	const rejecting = deciding?.decision === "REJECTED";
	const amount = deciding
		? `${formatNumber(deciding.line.qty)} ${deciding.line.uom_code} ${deciding.line.item.code}, lô ${deciding.line.lot.lot_code}`
		: "";

	return (
		<Card>
			<CardHeader>
				<CardTitle>
					{pending.length > 0 ? "Hàng trả chờ QC" : "QC đã quyết định xong"}
				</CardTitle>
				<CardDescription>
					{pending.length === 0
						? "Hàng nhận lại còn ở vị trí hàng trả thì phải chuyển về vị trí lưu trữ mới bán tiếp được."
						: canDecide
							? "Hàng đang bị giữ, chưa xuất hay chuyển được. Nhận lại để bán tiếp, hoặc loại để huỷ hàng."
							: "Hàng đang bị giữ tới khi người có quyền QC nhận lại hoặc loại."}
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{pending.length > 0 && (
					<ul className="divide-y rounded-2xl border">
						{pending.map((line) => {
							const blocked = line.lot.status !== "RELEASED";
							return (
								<li
									key={line.id}
									className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
								>
									<div className="min-w-48 flex-1 text-sm">
										<div className="font-medium break-words">
											{line.item.name}
										</div>
										<div className="text-xs text-muted-foreground">
											{formatNumber(line.qty)} {line.uom_code} ·{" "}
											<span className="font-mono">{binPath(line.bin)}</span>
										</div>
										<LotLink lot={line.lot} />
										{blocked && (
											<p className="text-xs text-amber-700 dark:text-amber-400">
												Lô đang "{lotStatusMap[line.lot.status].label}" nên chưa
												nhận lại được.
											</p>
										)}
									</div>
									{canDecide && (
										<div className="flex gap-2">
											<Button
												variant="outline"
												size="sm"
												onClick={() => ask(line, "REJECTED")}
											>
												<XIcon />
												Loại
											</Button>
											<Button
												size="sm"
												disabled={blocked}
												onClick={() => ask(line, "ACCEPTED")}
											>
												<CheckIcon />
												Nhận lại
											</Button>
										</div>
									)}
								</li>
							);
						})}
					</ul>
				)}
				{accepted.length > 0 && canTransfer && (
					<Link
						to="/stock-transfers/new"
						search={{ lot_ids: accepted.join(",") }}
						className={buttonVariants({ variant: "outline" })}
					>
						<ArrowRightLeftIcon />
						Chuyển hàng nhận lại về vị trí lưu trữ
					</Link>
				)}
			</CardContent>
			<ConfirmDialog
				key={`${deciding?.line.id}-${deciding?.decision}`}
				open={open}
				onOpenChange={setOpen}
				title={rejecting ? "Loại hàng khách trả?" : "Nhận lại hàng khách trả?"}
				description={
					rejecting
						? `Ghi huỷ ${amount} khỏi kho. Không đổi lại được quyết định.`
						: `Cho bán tiếp ${amount}. Không đổi lại được quyết định.`
				}
				confirmLabel={rejecting ? "Loại hàng" : "Nhận lại"}
				destructive={rejecting}
				reason={rejecting ? "required" : "optional"}
				reasonLabel={rejecting ? "Lý do loại" : "Ghi chú QC"}
				reasonMaxLength={500}
				onConfirm={(notes) =>
					deciding
						? run(
								() =>
									decide.mutateAsync({
										lineId: deciding.line.id,
										input: {
											decision: deciding.decision,
											notes: notes || undefined,
										},
									}),
								rejecting ? "Đã loại hàng" : "Đã nhận lại hàng",
							)
						: undefined
				}
			/>
		</Card>
	);
}
