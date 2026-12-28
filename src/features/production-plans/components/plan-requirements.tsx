import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShoppingCartIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type {
	PlanMaterial,
	ProductionPlanDetail,
} from "#/api/production-plan-api";
import { DecimalInput } from "#/components/common/decimal-input";
import { LoadError } from "#/components/common/load-error";
import { NameCell } from "#/components/common/name-cell";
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
import { Checkbox } from "#/components/ui/checkbox";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { VatSwitch } from "#/features/item-prices/components/vat-switch";
import { useWithVat } from "#/features/item-prices/vat";
import { dec } from "#/lib/decimal";
import { getErrorMessage } from "#/lib/form-errors";
import {
	formatDate,
	formatDateTime,
	formatMoney,
	formatNumber,
} from "#/lib/format";
import { planActionMap } from "../constants";
import { usePlanMutations } from "../hooks";
import { planRequirementsQueryOptions } from "../queries";
import {
	amountFor,
	initialDraft,
	type PurchaseDraft,
	pricePerUnit,
	toBase,
	toUnit,
	unitCode,
} from "../units";

function Qty({ m, value }: { m: PlanMaterial; value: string }) {
	if (dec.isZero(value))
		return <span className="text-muted-foreground">0</span>;
	return (
		<span className="whitespace-nowrap tabular-nums">
			{formatNumber(toUnit(m, value))}
		</span>
	);
}

function ItemName({ m }: { m: PlanMaterial }) {
	return (
		<div className="min-w-0">
			<Link
				to="/items/$itemId"
				params={{ itemId: m.item.id }}
				className="font-mono text-sm hover:underline"
			>
				{m.item.code}
			</Link>
			<div className="max-w-64 truncate text-xs text-muted-foreground">
				{m.item.name}
			</div>
		</div>
	);
}

function MakeTable({ rows }: { rows: PlanMaterial[] }) {
	if (rows.length === 0) return null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Bán thành phẩm cần sản xuất thêm</CardTitle>
				<CardDescription>
					Dùng bán thành phẩm còn trong kho trước; phần thiếu phải nấu thêm và
					đã được tính vào nguyên liệu cần mua.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Hàng</TableHead>
							<TableHead>Công thức</TableHead>
							<TableHead className="text-right">Cần dùng</TableHead>
							<TableHead className="text-right">Tồn dùng được</TableHead>
							<TableHead className="text-right">Cần làm thêm</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((m) => (
							<TableRow key={m.item.id}>
								<TableCell>
									<ItemName m={m} />
								</TableCell>
								<TableCell>
									{m.bom ? (
										<Link
											to="/boms/$bomId"
											params={{ bomId: m.bom.id }}
											className="font-mono text-sm hover:underline"
										>
											v{m.bom.version}
										</Link>
									) : (
										<StatusBadge status={m.action} map={planActionMap} />
									)}
								</TableCell>
								<TableCell className="text-right">
									<Qty m={m} value={m.required} /> {unitCode(m)}
								</TableCell>
								<TableCell className="text-right">
									<Qty m={m} value={m.available} />
								</TableCell>
								<TableCell className="text-right font-medium">
									<Qty m={m} value={m.suggested} /> {unitCode(m)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}

function BuyTable({
	plan,
	rows,
	canPurchase,
}: {
	plan: ProductionPlanDetail;
	rows: PlanMaterial[];
	canPurchase: boolean;
}) {
	const [withVat] = useWithVat();
	const { purchase } = usePlanMutations(plan.id);
	const [drafts, setDrafts] = useState<Record<string, PurchaseDraft>>(() =>
		Object.fromEntries(rows.map((m) => [m.item.id, initialDraft(m)])),
	);
	const [errors, setErrors] = useState<string[]>([]);
	const draftOf = (m: PlanMaterial) => drafts[m.item.id] ?? initialDraft(m);
	const setDraft = (m: PlanMaterial, next: Partial<PurchaseDraft>) =>
		setDrafts((d) => ({ ...d, [m.item.id]: { ...draftOf(m), ...next } }));

	const selected = rows.filter(
		(m) => canPurchase && m.action === "BUY" && draftOf(m).selected,
	);
	const total = dec.sum(
		rows.map((m) => amountFor(m, m.suggested, withVat) ?? "0"),
	);
	const selectedTotal = dec.sum(
		selected.map(
			(m) => amountFor(m, toBase(m, draftOf(m).qty || "0"), withVat) ?? "0",
		),
	);

	const submit = async () => {
		const problems: string[] = [];
		for (const m of selected) {
			const d = draftOf(m);
			if (!d.vendorId) problems.push(`${m.item.code}: chọn nhà cung cấp`);
			if (!dec.gt(d.qty || "0", 0))
				problems.push(`${m.item.code}: nhập số lượng mua`);
		}
		setErrors(problems);
		if (problems.length > 0 || selected.length === 0) return;
		try {
			const { data } = await purchase.mutateAsync(
				selected.map((m) => ({
					item_id: m.item.id,
					vendor_id: draftOf(m).vendorId,
					qty_base: toBase(m, draftOf(m).qty),
				})),
			);
			toast.add({
				type: "success",
				title: `Đã tạo ${data.length} đơn mua nháp: ${data.map((p) => p.po_number).join(", ")}`,
			});
			setDrafts((d) => {
				const next = { ...d };
				for (const m of selected)
					next[m.item.id] = { ...draftOf(m), selected: false };
				return next;
			});
		} catch (error) {
			setErrors([getErrorMessage(error)]);
		}
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>Hàng cần mua</CardTitle>
				<CardDescription>
					Nguyên liệu tính theo kg (hoặc lít), bao bì tính theo cái. Đề nghị mua
					= cần dùng − tồn dùng được
					{plan.include_incoming ? " − hàng đang về" : ""}
					{plan.include_min_stock ? " + tồn tối thiểu" : ""}.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="overflow-x-auto">
					<Table>
						<TableHeader>
							<TableRow>
								{canPurchase && <TableHead className="w-8" />}
								<TableHead>Hàng</TableHead>
								<TableHead className="text-right">Cần dùng</TableHead>
								<TableHead className="text-right">Tồn dùng được</TableHead>
								<TableHead className="text-right">Đang về</TableHead>
								<TableHead className="text-right">Tồn tối thiểu</TableHead>
								<TableHead className="text-right">Đề nghị mua</TableHead>
								<TableHead className="text-right">Đã đặt</TableHead>
								<TableHead className="text-right">Giá gần nhất</TableHead>
								<TableHead className="text-right">Ước tính</TableHead>
								{canPurchase ? (
									<>
										<TableHead className="min-w-32">Mua</TableHead>
										<TableHead className="min-w-48">Nhà cung cấp</TableHead>
									</>
								) : (
									<TableHead>Nhà cung cấp đề xuất</TableHead>
								)}
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((m) => {
								const d = draftOf(m);
								const price = pricePerUnit(m, withVat);
								const amount = amountFor(m, m.suggested, withVat);
								const enough = dec.isZero(m.suggested);
								const buyable = m.action === "BUY";
								return (
									<TableRow
										key={m.item.id}
										className={enough ? "text-muted-foreground" : undefined}
									>
										{canPurchase && (
											<TableCell>
												<Checkbox
													aria-label={`Chọn mua ${m.item.code}`}
													checked={buyable && d.selected}
													disabled={!buyable || m.vendors.length === 0}
													onCheckedChange={(selected) =>
														setDraft(m, { selected })
													}
												/>
											</TableCell>
										)}
										<TableCell>
											<ItemName m={m} />
											{!buyable && (
												<StatusBadge status={m.action} map={planActionMap} />
											)}
										</TableCell>
										<TableCell className="text-right">
											<Qty m={m} value={m.required} /> {unitCode(m)}
										</TableCell>
										<TableCell className="text-right">
											<Qty m={m} value={m.available} />
											{dec.gt(m.quarantine, 0) && (
												<div className="text-xs text-muted-foreground">
													+ <Qty m={m} value={m.quarantine} /> chờ QC
												</div>
											)}
										</TableCell>
										<TableCell className="text-right">
											<Qty m={m} value={m.incoming} />
										</TableCell>
										<TableCell className="text-right">
											<Qty m={m} value={m.min_stock} />
										</TableCell>
										<TableCell className="text-right font-medium">
											{enough ? (
												"Đủ"
											) : (
												<>
													<Qty m={m} value={m.suggested} /> {unitCode(m)}
												</>
											)}
										</TableCell>
										<TableCell className="text-right">
											<Qty m={m} value={m.ordered} />
										</TableCell>
										<TableCell className="text-right whitespace-nowrap">
											{price ? (
												<>
													{formatMoney(dec.round(price, 0))}
													<span className="text-xs text-muted-foreground">
														{" "}
														/{unitCode(m)}
													</span>
												</>
											) : (
												"—"
											)}
										</TableCell>
										<TableCell className="text-right whitespace-nowrap">
											{amount && !enough ? formatMoney(amount) : "—"}
										</TableCell>
										{canPurchase ? (
											<>
												<TableCell>
													<DecimalInput
														aria-label={`Số lượng mua ${m.item.code} (${unitCode(m)})`}
														value={d.qty}
														disabled={!buyable}
														onValueChange={(qty) => setDraft(m, { qty })}
													/>
												</TableCell>
												<TableCell>
													{m.vendors.length === 0 ? (
														<span className="text-xs text-amber-700 dark:text-amber-400">
															Chưa có nhà cung cấp bán hàng này
														</span>
													) : (
														<Select<string | null>
															value={d.vendorId || null}
															onValueChange={(v) =>
																setDraft(m, { vendorId: v ?? "" })
															}
															items={m.vendors.map((v) => ({
																value: v.id,
																label: `${v.code} – ${v.name}`,
															}))}
															disabled={!buyable}
														>
															<SelectTrigger
																className="w-full min-w-56 whitespace-normal data-[size=default]:h-auto data-[size=default]:min-h-8 *:data-[slot=select-value]:line-clamp-none"
																aria-label={`Nhà cung cấp cho ${m.item.code}`}
															>
																<SelectValue placeholder="Chọn nhà cung cấp" />
															</SelectTrigger>
															<SelectContent className="w-max min-w-(--anchor-width) max-w-(--available-width)">
																{m.vendors.map((v) => (
																	<SelectItem key={v.id} value={v.id}>
																		{v.code} – {v.name}
																	</SelectItem>
																))}
															</SelectContent>
														</Select>
													)}
												</TableCell>
											</>
										) : (
											<TableCell>
												{m.suggested_vendor ? (
													<NameCell
														name={m.suggested_vendor.name}
														code={m.suggested_vendor.code}
													/>
												) : (
													"—"
												)}
											</TableCell>
										)}
									</TableRow>
								);
							})}
						</TableBody>
						<TableFooter>
							<TableRow>
								<TableCell colSpan={canPurchase ? 9 : 8} className="text-right">
									Tổng ước tính {withVat ? "(có VAT)" : "(chưa VAT)"}
								</TableCell>
								<TableCell className="text-right font-medium whitespace-nowrap">
									{formatMoney(total)}
								</TableCell>
								<TableCell colSpan={canPurchase ? 2 : 1} />
							</TableRow>
						</TableFooter>
					</Table>
				</div>
				{errors.length > 0 && (
					<WarningBox>
						<ul className="list-disc space-y-1 pl-4">
							{errors.map((e) => (
								<li key={e}>{e}</li>
							))}
						</ul>
					</WarningBox>
				)}
				{canPurchase && (
					<div className="flex flex-wrap items-center justify-end gap-3">
						<span className="text-sm text-muted-foreground">
							Đã chọn {selected.length} hàng · ước tính{" "}
							{formatMoney(selectedTotal)}
						</span>
						<Button
							type="button"
							disabled={selected.length === 0 || purchase.isPending}
							onClick={submit}
						>
							<ShoppingCartIcon />
							Tạo đơn mua nháp
						</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

export function PlanRequirements({ plan }: { plan: ProductionPlanDetail }) {
	const query = useQuery(planRequirementsQueryOptions(plan.id));
	const canCreatePlan = usePermission("PRODUCTION_ORDER_CREATE");
	const canCreatePo = usePermission("PURCHASE_ORDER_CREATE");
	const canPurchase =
		canCreatePlan && canCreatePo && plan.status === "CONFIRMED";

	const [make, buy] = useMemo(() => {
		const all = query.data?.materials ?? [];
		return [
			all.filter((m) => m.action === "MAKE"),
			all.filter((m) => m.action !== "MAKE"),
		];
	}, [query.data]);

	if (query.isPending) return <Skeleton className="h-64 w-full" />;
	if (query.isError)
		return <LoadError error={query.error} onRetry={() => query.refetch()} />;
	const reqs = query.data;
	const noBom = buy.filter((m) => m.action === "NO_BOM");

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-muted-foreground">
					{reqs.live
						? `Tính theo tồn kho hiện tại (${formatDateTime(reqs.computed_at)}); chốt kế hoạch để giữ cố định số liệu.`
						: `Số liệu chốt lúc ${formatDateTime(reqs.computed_at)}.`}
					{reqs.stock_date &&
						` Chỉ tính lô còn hạn tới ngày ${formatDate(reqs.stock_date)}.`}
				</p>
				<VatSwitch />
			</div>
			{noBom.length > 0 && (
				<WarningBox>
					Bán thành phẩm chưa có công thức đang hiệu lực:{" "}
					{noBom.map((m) => m.item.code).join(", ")}. Lập hoặc duyệt công thức
					để tính được nguyên liệu cho phần thiếu.
				</WarningBox>
			)}
			<MakeTable rows={make} />
			{buy.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Chưa có nhu cầu vật tư nào.
				</p>
			) : (
				<BuyTable
					key={reqs.computed_at}
					plan={plan}
					rows={buy}
					canPurchase={canPurchase}
				/>
			)}
		</div>
	);
}
