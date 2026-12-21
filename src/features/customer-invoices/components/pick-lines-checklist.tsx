import type { UseQueryResult } from "@tanstack/react-query";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatMoney, formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";
import {
	groupState,
	type PickGroup,
	toggleGroup,
	toggleLine,
} from "../pick-lines";

export function PickLinesChecklist({
	query,
	value,
	onChange,
	invalid,
	currency,
	emptyMessage,
	errorMessage,
}: {
	query: UseQueryResult<PickGroup[]>;
	value: string[];
	onChange: (ids: string[]) => void;
	invalid?: boolean;
	currency?: string;
	emptyMessage: string;
	errorMessage: string;
}) {
	if (query.isPending)
		return (
			<div className="space-y-2">
				<Skeleton className="h-12 w-full" />
				<Skeleton className="h-12 w-full" />
			</div>
		);
	if (query.isError)
		return (
			<p className="text-sm text-destructive">
				{getErrorMessage(query.error, errorMessage)}
			</p>
		);
	const groups = query.data;
	if (groups.length === 0)
		return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;

	return (
		<ul
			className={cn(
				"max-h-[28rem] divide-y overflow-y-auto rounded-2xl border",
				invalid && "border-destructive",
			)}
		>
			{groups.map((group) => {
				const state = groupState(group, value);
				const groupId = `pick-doc-${group.docId}`;
				const money = currency ?? group.currencies[0] ?? "VND";
				return (
					<li key={group.docId}>
						<label
							htmlFor={groupId}
							className="flex cursor-pointer items-center gap-3 bg-muted/30 px-3 py-2.5 hover:bg-muted/50"
						>
							<Checkbox
								id={groupId}
								checked={state === "all"}
								indeterminate={state === "some"}
								onCheckedChange={(next) =>
									onChange(toggleGroup(group, value, next))
								}
							/>
							<span className="min-w-0 flex-1">
								<span className="flex flex-wrap items-center gap-x-2">
									<span className="font-mono text-sm">{group.docNumber}</span>
									<span className="font-mono text-xs text-muted-foreground">
										{group.orderNumbers.join(", ")}
									</span>
								</span>
								<span className="block text-xs text-muted-foreground">
									{formatDateTime(group.docDate)} · {group.lines.length} dòng
									{group.currencies.length > 1 &&
										` · nhiều loại tiền (${group.currencies.join(", ")})`}
								</span>
							</span>
							<span className="shrink-0 text-right text-sm whitespace-nowrap">
								{formatMoney(group.amount, money)}
								<span className="block text-xs text-muted-foreground">
									{group.unpriced > 0
										? `${group.unpriced} dòng chưa có giá`
										: "chưa VAT"}
								</span>
							</span>
						</label>
						<ul className="divide-y border-t">
							{group.lines.map((line) => {
								const lineId = `pick-line-${line.id}`;
								return (
									<li key={line.id}>
										<label
											htmlFor={lineId}
											className="flex cursor-pointer items-start gap-3 py-2 pr-3 pl-9 hover:bg-muted/30"
										>
											<Checkbox
												id={lineId}
												className="mt-0.5"
												checked={value.includes(line.id)}
												onCheckedChange={(next) =>
													onChange(toggleLine(value, line.id, next))
												}
											/>
											<span className="min-w-0 flex-1 text-sm">
												<span className="block truncate">
													<span className="font-mono">{line.itemCode}</span> —{" "}
													{line.itemName}
												</span>
												<span className="block font-mono text-xs text-muted-foreground">
													#{line.lineNo}
													{line.lotCode && ` · lô ${line.lotCode}`}
												</span>
											</span>
											<span className="shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground">
												Còn {formatNumber(line.remainingQty)} {line.uomCode}
												<span className="block">
													{line.unitPrice === null
														? "Chưa có giá"
														: formatMoney(
																line.unitPrice,
																line.currency ?? money,
															)}
												</span>
											</span>
										</label>
									</li>
								);
							})}
						</ul>
					</li>
				);
			})}
		</ul>
	);
}
