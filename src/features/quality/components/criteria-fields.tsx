import {
	type AnyFieldApi,
	type AnyFormApi,
	Field,
	useStore,
} from "@tanstack/react-form";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { DragHandle } from "#/components/common/drag-handle";
import { useDragSort } from "#/components/common/drag-sort";
import {
	CellInput,
	SelectFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { FieldLabel } from "#/components/ui/field";
import { cn } from "#/lib/utils";
import { criterionKindOptions, stepSectionOptions } from "../constants";
import type { CriterionValues } from "../spec-form";

type ListProps<R extends CriterionValues> = {
	form: AnyFormApi;
	noun: string;
	max: number;
	empty: string;
	withSection?: boolean;
	newRow: (last: R | undefined) => R;
};

export function CriteriaFields<R extends CriterionValues>(props: ListProps<R>) {
	return (
		<Field form={props.form} name="criteria" mode="array">
			{(list) => <CriterionList {...props} list={list} />}
		</Field>
	);
}

function CriterionList<R extends CriterionValues>({
	form,
	list,
	noun,
	max,
	empty,
	withSection,
	newRow,
}: ListProps<R> & { list: AnyFieldApi }) {
	const rows = list.state.value as R[];
	const sort = useDragSort((from, to) => list.moveValue(from, to));
	return (
		<>
			{rows.length === 0 && (
				<p className="text-sm text-muted-foreground">{empty}</p>
			)}
			{rows.map((c, i) => (
				<div
					key={c.key}
					{...sort.itemProps(i)}
					className={cn(
						"space-y-3 rounded-2xl border p-3",
						sort.state(i).target && "border-primary",
					)}
				>
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-1 text-sm font-medium">
							<DragHandle
								label={`Kéo để đổi thứ tự ${noun} ${i + 1}`}
								{...sort.handleProps(i)}
							/>
							<span className="first-letter:uppercase">
								{noun} {i + 1}
							</span>
						</div>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={`Xoá ${noun} ${i + 1}`}
							onClick={() => list.removeValue(i)}
						>
							<Trash2Icon />
						</Button>
					</div>
					<CriterionFields
						form={form}
						path={`criteria[${i}]`}
						noun={noun}
						withSection={withSection}
					/>
				</div>
			))}
			<Button
				type="button"
				variant="outline"
				disabled={rows.length >= max}
				onClick={() => list.pushValue(newRow(rows.at(-1)))}
			>
				<PlusIcon />
				Thêm {noun}
			</Button>
		</>
	);
}

export function CriterionFields({
	form,
	path,
	noun,
	withSection,
}: {
	form: AnyFormApi;
	path: string;
	noun: string;
	withSection?: boolean;
}) {
	const kind = useStore(
		form.store,
		() => form.getFieldValue(`${path}.kind`) as string,
	);
	return (
		<div className="grid gap-3 sm:grid-cols-6">
			<Field form={form} name={`${path}.name`}>
				{(field) => (
					<TextFormField
						className="sm:col-span-3"
						field={field}
						label={`Tên ${noun}`}
						required
						maxLength={255}
						placeholder={
							withSection
								? "Vd: Gia nhiệt pha A, Độ pH"
								: "Vd: pH, Độ nhớt, Màu sắc"
						}
					/>
				)}
			</Field>
			<Field form={form} name={`${path}.method`}>
				{(field) => (
					<TextFormField
						className="sm:col-span-3"
						field={field}
						label={withSection ? "Cách làm / cách kiểm" : "Phương pháp thử"}
						maxLength={255}
						placeholder={
							withSection
								? "Vd: Khuấy 1500 vòng/phút, 20 phút"
								: "Vd: Máy đo pH, 25 °C"
						}
					/>
				)}
			</Field>
			{withSection && (
				<Field form={form} name={`${path}.section`}>
					{(field) => (
						<SelectFormField
							className="sm:col-span-3"
							field={field}
							label="Nhóm"
							options={stepSectionOptions}
						/>
					)}
				</Field>
			)}
			<Field form={form} name={`${path}.kind`}>
				{(field) => (
					<SelectFormField
						className={withSection ? "sm:col-span-3" : "sm:col-span-2"}
						field={field}
						label="Kiểu"
						options={criterionKindOptions}
					/>
				)}
			</Field>
			{kind === "NUMERIC" ? (
				<>
					<div
						className={cn(
							"space-y-2",
							withSection ? "sm:col-span-4" : "sm:col-span-3",
						)}
					>
						<FieldLabel htmlFor={`${path}.min_value`}>
							Giới hạn (từ – đến)
						</FieldLabel>
						<div className="flex items-start gap-2">
							<Field form={form} name={`${path}.min_value`}>
								{(field) => (
									<CellInput
										field={field}
										className="min-w-0 flex-1 space-y-1"
										inputMode="decimal"
										placeholder="Từ"
										aria-label="Giới hạn dưới"
									/>
								)}
							</Field>
							<Field form={form} name={`${path}.max_value`}>
								{(field) => (
									<CellInput
										field={field}
										className="min-w-0 flex-1 space-y-1"
										inputMode="decimal"
										placeholder="Đến"
										aria-label="Giới hạn trên"
									/>
								)}
							</Field>
						</div>
					</div>
					<Field form={form} name={`${path}.unit`}>
						{(field) => (
							<TextFormField
								className={withSection ? "sm:col-span-2" : "sm:col-span-1"}
								field={field}
								label="Đơn vị"
								maxLength={50}
								placeholder="%, cP"
							/>
						)}
					</Field>
				</>
			) : (
				<Field form={form} name={`${path}.expected`}>
					{(field) => (
						<TextFormField
							className={withSection ? "sm:col-span-6" : "sm:col-span-4"}
							field={field}
							label="Yêu cầu"
							required
							maxLength={500}
							placeholder={
								withSection
									? "Vd: Tan hết, đồng nhất, không vón cục"
									: "Vd: Chất lỏng trong, không màu"
							}
						/>
					)}
				</Field>
			)}
		</div>
	);
}
