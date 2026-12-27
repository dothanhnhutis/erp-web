import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRightLeftIcon } from "lucide-react";
import { useState } from "react";
import type { OperationMode } from "#/api/operation-mode-api";
import {
	HistoryCard,
	Timeline,
	TimelineItem,
} from "#/components/common/audit-timeline";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import {
	operationModeMap,
	operationModeRules,
	readinessItems,
} from "#/features/operation-mode/constants";
import { useChangeOperationMode } from "#/features/operation-mode/hooks";
import { operationModeOverviewQueryOptions } from "#/features/operation-mode/queries";
import { formatNumber } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_adminLayout/operation-mode/")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "OPERATION_MODE_CHANGE"),
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(operationModeOverviewQueryOptions),
	component: OperationModePage,
});

const MODES: readonly OperationMode[] = ["BASIC", "GMP"];

function OperationModePage() {
	const { data } = useSuspenseQuery(operationModeOverviewQueryOptions);
	const change = useChangeOperationMode();
	const [open, setOpen] = useState(false);
	const next: OperationMode = data.mode === "BASIC" ? "GMP" : "BASIC";
	const nextLabel = operationModeMap[next].label;
	const left = readinessItems.filter((item) => data.readiness[item.key] > 0);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title={
					<span className="flex flex-wrap items-center gap-3">
						Chế độ vận hành
						<StatusBadge status={data.mode} map={operationModeMap} />
					</span>
				}
				description="Đổi chế độ chỉ đổi cách làm từ lúc đổi trở đi: lô, phiếu và lịch sử cũ giữ nguyên."
				actions={
					<Button onClick={() => setOpen(true)}>
						<ArrowRightLeftIcon />
						Chuyển sang {nextLabel}
					</Button>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
				<div className="min-w-0 space-y-6">
					<div className="grid gap-4 md:grid-cols-2">
						{MODES.map((mode) => (
							<Card
								key={mode}
								className={cn(mode === data.mode && "ring-2 ring-primary")}
							>
								<CardHeader>
									<CardTitle>{operationModeMap[mode].label}</CardTitle>
									<CardDescription>
										{mode === data.mode ? "Đang áp dụng" : "Chưa áp dụng"}
									</CardDescription>
								</CardHeader>
								<CardContent>
									<ul className="list-disc space-y-1.5 pl-4 text-sm">
										{operationModeRules[mode].map((rule) => (
											<li key={rule}>{rule}</li>
										))}
									</ul>
								</CardContent>
							</Card>
						))}
					</div>

					<Card>
						<CardHeader>
							<CardTitle>Việc còn lại trước khi lên GMP</CardTitle>
							<CardDescription>
								Bấm vào từng dòng để mở danh sách lô cần xử lý.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<ul className="divide-y">
								{readinessItems.map((item) => {
									const count = data.readiness[item.key];
									return (
										<li key={item.key}>
											<Link
												to="/lots"
												search={item.search}
												className="flex items-center justify-between gap-4 py-3 text-sm hover:underline"
											>
												<span>
													<span className="block font-medium">
														{item.label}
													</span>
													<span className="text-xs text-muted-foreground">
														{item.hint}
													</span>
												</span>
												<span
													className={cn(
														"text-lg font-semibold tabular-nums",
														count > 0
															? "text-amber-700 dark:text-amber-400"
															: "text-muted-foreground",
													)}
												>
													{formatNumber(count)}
												</span>
											</Link>
										</li>
									);
								})}
							</ul>
						</CardContent>
					</Card>
				</div>

				<HistoryCard title="Lịch sử đổi chế độ">
					{data.history.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							Chưa đổi lần nào, hệ thống đang chạy theo mặc định GMP.
						</p>
					) : (
						<Timeline>
							{data.history.map((entry) => (
								<TimelineItem
									key={entry.id}
									title={
										<>
											<span className="text-muted-foreground">Chuyển sang</span>
											<StatusBadge status={entry.mode} map={operationModeMap} />
										</>
									}
									by={entry.created_by}
									at={entry.created_at}
									note={entry.reason}
								/>
							))}
						</Timeline>
					)}
				</HistoryCard>
			</div>

			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={`Chuyển sang chế độ ${nextLabel}?`}
				description="Áp dụng ngay cho mọi người dùng. Người đổi, thời điểm và lý do được lưu lại, không xoá được."
				confirmLabel={`Chuyển sang ${nextLabel}`}
				reason="required"
				reasonLabel="Lý do chuyển"
				onConfirm={(reason) =>
					runAction(
						() => change.mutateAsync({ mode: next, reason }),
						`Đã chuyển sang chế độ ${nextLabel}`,
					)
				}
			>
				{next === "GMP" && left.length > 0 && (
					<WarningBox>
						<p className="font-medium">Còn việc chưa xử lý xong:</p>
						<ul className="list-disc pl-4">
							{left.map((item) => (
								<li key={item.key}>
									{item.label}: {formatNumber(data.readiness[item.key])}
								</li>
							))}
						</ul>
					</WarningBox>
				)}
			</ConfirmDialog>
		</div>
	);
}
