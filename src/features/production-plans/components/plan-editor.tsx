import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import type { ProductionPlanDetail } from "#/api/production-plan-api";
import { DatePicker } from "#/components/common/date-pickers";
import { DecimalInput } from "#/components/common/decimal-input";
import { useDragSort } from "#/components/common/drag-sort";
import { dropMark, MoveControls } from "#/components/common/move-controls";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { toast } from "#/components/ui/toast";
import { BomCombobox } from "#/features/boms/components/bom-combobox";
import { inEffect } from "#/features/boms/components/bom-versions-card";
import { outputItemTypes } from "#/features/boms/constants";
import { bomListQueryOptions } from "#/features/boms/queries";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { getErrorMessage } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { moveItem } from "#/lib/reorder";
import { cn } from "#/lib/utils";
import { MAX_PLAN_LINES } from "../constants";
import { useCreatePlan, usePlanMutations } from "../hooks";
import {
	emptyLine,
	type PlanFormValue,
	type PlanLineValue,
	planFormErrors,
	planFormValue,
	toPlanInput,
} from "../plan-form";

const OUTPUT_TYPES = [
	...new Set([...outputItemTypes.COMPOUNDING, ...outputItemTypes.PACKAGING]),
];

type DragProps = ReturnType<ReturnType<typeof useDragSort>["itemProps"]>;

function PlanLineRow({
	line,
	index,
	onChange,
	onRemove,
	removable,
	drag,
	mark,
	controls,
}: {
	line: PlanLineValue;
	index: number;
	onChange: (next: PlanLineValue) => void;
	onRemove: () => void;
	removable: boolean;
	drag: DragProps;
	mark: string;
	controls: React.ReactNode;
}) {
	const itemId = line.item?.id;
	const boms = useQuery({
		...bomListQueryOptions({
			item_id: itemId,
			status: "ACTIVE",
			page_size: 50,
		}),
		enabled: !!itemId && !line.bom,
	});

	useEffect(() => {
		if (line.bom || !boms.data) return;
		const found = boms.data.items.find((b) => inEffect(b, line.planned_date));
		if (found) onChange({ ...line, bom: found });
	}, [boms.data, line, onChange]);

	const id = (name: string) => `plan-line-${line.key}-${name}`;
	const noBom =
		!!itemId && !line.bom && boms.isSuccess && boms.data.items.length === 0;

	return (
		<div {...drag} className={cn("space-y-3 rounded-2xl border p-3", mark)}>
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-1">
					{controls}
					<span className="text-sm font-medium">Dòng {index + 1}</span>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					disabled={!removable}
					aria-label={`Xoá dòng ${index + 1}`}
					onClick={onRemove}
				>
					<Trash2Icon />
				</Button>
			</div>
			<div className="grid gap-3 md:grid-cols-2">
				<Field>
					<FieldLabel htmlFor={id("item")}>
						Hàng cần sản xuất<span className="text-destructive">*</span>
					</FieldLabel>
					<ItemCombobox
						id={id("item")}
						value={line.item}
						allowedTypes={OUTPUT_TYPES}
						onChange={(item) =>
							onChange({ ...line, item, bom: null, uom_id: "" })
						}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor={id("bom")}>
						Công thức<span className="text-destructive">*</span>
					</FieldLabel>
					<BomCombobox
						id={id("bom")}
						itemId={itemId}
						value={line.bom}
						placeholder="Tự chọn bản hiệu lực vào ngày dự kiến"
						onChange={(bom) => onChange({ ...line, bom })}
					/>
					{noBom && (
						<p className="text-sm text-amber-700 dark:text-amber-400">
							Hàng này chưa có công thức đang dùng.
						</p>
					)}
				</Field>
			</div>
			<div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
				<Field>
					<FieldLabel htmlFor={id("qty")}>
						Số lượng<span className="text-destructive">*</span>
					</FieldLabel>
					<DecimalInput
						id={id("qty")}
						value={line.qty}
						onValueChange={(qty) => onChange({ ...line, qty })}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor={id("uom")}>Đơn vị</FieldLabel>
					<UnitSelect
						id={id("uom")}
						itemId={itemId}
						value={line.uom_id}
						onChange={(uom_id) => onChange({ ...line, uom_id })}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor={id("date")}>
						Ngày dự kiến<span className="text-destructive">*</span>
					</FieldLabel>
					<DatePicker
						id={id("date")}
						value={line.planned_date}
						onChange={(planned_date) =>
							onChange({
								...line,
								planned_date,
								bom:
									line.bom &&
									!inEffect({ status: "ACTIVE", ...line.bom }, planned_date)
										? null
										: line.bom,
							})
						}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor={id("notes")}>Ghi chú</FieldLabel>
					<Input
						id={id("notes")}
						value={line.notes}
						maxLength={500}
						onChange={(e) => onChange({ ...line, notes: e.target.value })}
					/>
				</Field>
			</div>
		</div>
	);
}

export function PlanEditor({ plan }: { plan?: ProductionPlanDetail }) {
	const navigate = useNavigate();
	const create = useCreatePlan();
	const { update } = usePlanMutations(plan?.id ?? "");
	const [value, setValue] = useState<PlanFormValue>(() =>
		planFormValue(plan, todayVN()),
	);
	const [errors, setErrors] = useState<string[]>([]);
	const saving = create.isPending || update.isPending;

	const setLine = (index: number) => (next: PlanLineValue) =>
		setValue((v) => ({
			...v,
			lines: v.lines.map((l, i) => (i === index ? next : l)),
		}));

	const count = value.lines.length;
	const move = (from: number, to: number) =>
		setValue((v) => ({ ...v, lines: moveItem(v.lines, from, to) }));
	const sort = useDragSort(move);

	const save = async () => {
		const found = planFormErrors(value);
		setErrors(found);
		if (found.length > 0) return;
		try {
			if (plan) {
				await update.mutateAsync(toPlanInput(value, plan.revision));
				toast.add({ type: "success", title: "Đã lưu kế hoạch" });
			} else {
				const { data } = await create.mutateAsync(toPlanInput(value));
				toast.add({
					type: "success",
					title: `Đã lập kế hoạch ${data.plan_number}`,
				});
				await navigate({
					to: "/production-plans/$planId",
					params: { planId: data.id },
				});
			}
		} catch (error) {
			setErrors([getErrorMessage(error)]);
		}
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>{plan ? "Sửa kế hoạch" : "Lập kế hoạch"}</CardTitle>
				<CardDescription>
					Chọn hàng, công thức và số lượng cần sản xuất. Lưu để tính lại danh
					sách nguyên vật liệu, bao bì cần mua bên dưới.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="grid gap-3 md:grid-cols-2">
					<Field>
						<FieldLabel htmlFor="plan-title">Tên kế hoạch</FieldLabel>
						<Input
							id="plan-title"
							value={value.title}
							maxLength={200}
							placeholder="Ví dụ: Sản xuất tháng 1"
							onChange={(e) =>
								setValue((v) => ({ ...v, title: e.target.value }))
							}
						/>
					</Field>
					<Field>
						<FieldLabel htmlFor="plan-notes">Ghi chú</FieldLabel>
						<Textarea
							id="plan-notes"
							rows={1}
							value={value.notes}
							maxLength={2000}
							onChange={(e) =>
								setValue((v) => ({ ...v, notes: e.target.value }))
							}
						/>
					</Field>
				</div>
				<div className="flex flex-wrap gap-6">
					<div className="flex items-center gap-2">
						<Switch
							id="plan-incoming"
							checked={value.include_incoming}
							onCheckedChange={(include_incoming) =>
								setValue((v) => ({ ...v, include_incoming }))
							}
						/>
						<Label htmlFor="plan-incoming" className="font-normal">
							Trừ hàng đang về (đơn mua đã xác nhận, chưa nhận đủ)
						</Label>
					</div>
					<div className="flex items-center gap-2">
						<Switch
							id="plan-min-stock"
							checked={value.include_min_stock}
							onCheckedChange={(include_min_stock) =>
								setValue((v) => ({ ...v, include_min_stock }))
							}
						/>
						<Label htmlFor="plan-min-stock" className="font-normal">
							Mua thêm cho đủ tồn tối thiểu
						</Label>
					</div>
				</div>
				<div className="space-y-3">
					{value.lines.map((line, index) => (
						<PlanLineRow
							key={line.key}
							line={line}
							index={index}
							removable={count > 1}
							drag={sort.itemProps(index)}
							mark={dropMark(sort.state(index))}
							controls={
								count > 1 && (
									<MoveControls
										handle={sort.handleProps(index)}
										no={index + 1}
										index={index}
										count={count}
										onMove={move}
									/>
								)
							}
							onChange={setLine(index)}
							onRemove={() =>
								setValue((v) => ({
									...v,
									lines: v.lines.filter((l) => l.key !== line.key),
								}))
							}
						/>
					))}
					<Button
						type="button"
						variant="outline"
						disabled={value.lines.length >= MAX_PLAN_LINES}
						onClick={() =>
							setValue((v) => ({
								...v,
								lines: [
									...v.lines,
									emptyLine(v.lines.at(-1)?.planned_date ?? todayVN()),
								],
							}))
						}
					>
						<PlusIcon />
						Thêm dòng
					</Button>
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
			</CardContent>
			<CardFooter className="justify-end">
				<Button type="button" disabled={saving} onClick={save}>
					{saving ? <Spinner /> : <SaveIcon />}
					{plan ? "Lưu kế hoạch" : "Lập kế hoạch"}
				</Button>
			</CardFooter>
		</Card>
	);
}
