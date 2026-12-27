import type { AnyFieldApi, AnyFormApi } from "@tanstack/react-form";
import { XIcon } from "lucide-react";
import type { DocumentRef } from "#/api/case-api";
import type { CustomerRef } from "#/api/customer-api";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { CustomerCombobox } from "#/features/customers/components/customer-combobox";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import {
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import {
	ProductionOrderCombobox,
	type ProductionOrderOption,
} from "#/features/production-orders/components/production-order-combobox";
import { todayVN } from "#/lib/format";
import { CaseRows } from "./case-rows";
import { DocumentCombobox } from "./document-combobox";
import { type CaseField, fieldLimit, mapOptions, yesNoOptions } from "./fields";

type PickedLot = Pick<LotOption, "id" | "lot_code">;

const REPORTABLE_ORDERS = ["RELEASED", "IN_PROGRESS", "COMPLETED"] as const;

export function CaseFieldInput({
	def,
	field,
	form,
}: {
	def: CaseField;
	field: AnyFieldApi;
	form: AnyFormApi;
}) {
	const base = {
		field,
		label: def.label,
		description: def.description,
		required: def.required,
		className:
			def.kind === "textarea" || def.wide ? "sm:col-span-2" : undefined,
	};
	const picker = {
		id: field.name,
		invalid: field.state.meta.errors.length > 0,
		clearable: true,
	};
	switch (def.kind) {
		case "text":
			return (
				<TextFormField
					{...base}
					maxLength={fieldLimit(def)}
					placeholder={def.placeholder}
				/>
			);
		case "textarea":
			return (
				<TextareaFormField
					{...base}
					maxLength={fieldLimit(def)}
					placeholder={def.placeholder}
				/>
			);
		case "date":
			return (
				<TextFormField
					{...base}
					type="date"
					max={def.future ? undefined : todayVN()}
				/>
			);
		case "int":
			return (
				<TextFormField
					{...base}
					inputMode="numeric"
					maxLength={9}
					placeholder={def.placeholder}
				/>
			);
		case "rows":
			return <CaseRows def={def} form={form} />;
		case "document":
			return (
				<FormField {...base}>
					<DocumentCombobox
						{...picker}
						value={field.state.value as DocumentRef | null}
						onChange={field.handleChange}
					/>
				</FormField>
			);
		case "select":
		case "yesno":
			return (
				<SelectFormField
					{...base}
					options={
						def.kind === "yesno"
							? yesNoOptions
							: def.map
								? mapOptions(def.map)
								: (def.options ?? [])
					}
				/>
			);
		case "order":
			return (
				<FormField {...base}>
					<ProductionOrderCombobox
						{...picker}
						statuses={REPORTABLE_ORDERS}
						value={field.state.value as ProductionOrderOption | null}
						onChange={field.handleChange}
					/>
				</FormField>
			);
		case "customer":
			return (
				<FormField {...base}>
					<CustomerCombobox
						{...picker}
						value={field.state.value as CustomerRef | null}
						onChange={field.handleChange}
					/>
				</FormField>
			);
		case "item":
			return (
				<FormField {...base}>
					<ItemCombobox
						{...picker}
						value={field.state.value as ItemOption | null}
						onChange={(item) => {
							field.handleChange(item);
							form.setFieldValue("lot", null);
						}}
					/>
				</FormField>
			);
		case "lot":
			return (
				<FormField {...base}>
					<LotCombobox
						{...picker}
						filter={{
							item_id: (form.state.values.item as ItemOption | null)?.id,
						}}
						value={field.state.value as LotOption | null}
						onChange={(lot) => {
							field.handleChange(lot);
							if (lot?.item) form.setFieldValue("item", lot.item);
						}}
					/>
				</FormField>
			);
		case "lots": {
			const lots = field.state.value as PickedLot[];
			return (
				<FormField {...base}>
					<LotCombobox
						id={field.name}
						value={null}
						placeholder="Tìm lô để thêm..."
						onChange={(lot) => {
							if (lot && !lots.some((l) => l.id === lot.id))
								field.handleChange([...lots, lot]);
						}}
					/>
					{lots.length > 0 && (
						<ul className="flex flex-wrap gap-2">
							{lots.map((l) => (
								<li
									key={l.id}
									className="flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 font-mono text-sm"
								>
									{l.lot_code}
									<Button
										type="button"
										variant="ghost"
										size="icon-xs"
										aria-label={`Bỏ lô ${l.lot_code}`}
										onClick={() =>
											field.handleChange(lots.filter((x) => x.id !== l.id))
										}
									>
										<XIcon />
									</Button>
								</li>
							))}
						</ul>
					)}
				</FormField>
			);
		}
	}
}
