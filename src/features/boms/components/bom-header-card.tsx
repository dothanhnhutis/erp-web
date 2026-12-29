import { CheckIcon } from "lucide-react";
import type { BomDetail } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { cn } from "#/lib/utils";
import {
	outputItemTypes,
	productionTypeLabels,
	productionTypeOptions,
} from "../constants";
import type { BomForm } from "./bom-editor";

export function BomHeaderCard({
	form,
	bom,
	onTypeChange,
}: {
	form: BomForm;
	bom?: BomDetail;
	onTypeChange: (type: ProductionType) => void;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin công thức</CardTitle>
				<CardDescription>
					Lượng quy chiếu là lượng hàng ra mà các định mức bên dưới được tính
					cho (vd công thức cho 100 kg). Hiệu suất &lt; 100% thì lệnh sản xuất
					cần xuất nhiều nguyên vật liệu hơn.
				</CardDescription>
				{bom && (
					<CardAction>
						<Badge variant="secondary">
							{productionTypeLabels[bom.production_type]}
						</Badge>
					</CardAction>
				)}
			</CardHeader>
			<CardContent>
				<FieldGroup>
					{!bom && (
						<form.Field
							name="production_type"
							listeners={{ onChange: ({ value }) => onTypeChange(value) }}
						>
							{(field) => (
								<fieldset>
									<legend className="mb-2 text-sm font-medium">
										Loại sản xuất{" "}
										<span className="ml-1 text-destructive">*</span>
									</legend>
									<div className="flex flex-wrap gap-2">
										{productionTypeOptions.map((o) => {
											const active = field.state.value === o.value;
											return (
												<label
													key={o.value}
													className={cn(
														"flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
														active && "border-primary ring-1 ring-primary",
													)}
												>
													<input
														type="radio"
														name={field.name}
														value={o.value}
														checked={active}
														onChange={() => field.handleChange(o.value)}
														onBlur={field.handleBlur}
														className="sr-only"
													/>
													{active && <CheckIcon className="size-4" />}
													{o.label}
												</label>
											);
										})}
									</div>
								</fieldset>
							)}
						</form.Field>
					)}
					<form.Subscribe selector={(s) => s.values.production_type}>
						{(type) => (
							<form.Field
								name="item"
								listeners={{
									onChange: () => form.setFieldValue("uom_id", ""),
								}}
							>
								{(field) => (
									<FormField
										field={field}
										label="Hàng ra"
										required
										description={
											bom
												? "Không đổi được hàng ra của công thức."
												: type === "COMPOUNDING"
													? "Bán thành phẩm hoặc thành phẩm."
													: "Thành phẩm."
										}
									>
										<ItemCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											allowedTypes={outputItemTypes[type]}
											disabled={!!bom}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						)}
					</form.Subscribe>
					<div className="grid gap-4 sm:grid-cols-3">
						<form.Field name="output_qty">
							{(field) => (
								<TextFormField
									field={field}
									label="Lượng quy chiếu"
									required
									inputMode="decimal"
								/>
							)}
						</form.Field>
						<form.Subscribe selector={(s) => s.values.item?.id ?? ""}>
							{(itemId) => (
								<form.Field name="uom_id">
									{(field) => (
										<FormField field={field} label="Đơn vị" required>
											<UnitSelect
												id={field.name}
												itemId={itemId || undefined}
												value={field.state.value}
												onChange={field.handleChange}
												current={form.state.values.current_uom}
												invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
							)}
						</form.Subscribe>
						<form.Field name="yield_pct">
							{(field) => (
								<TextFormField
									field={field}
									label="Hiệu suất"
									required
									inputMode="decimal"
									suffix="%"
								/>
							)}
						</form.Field>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<form.Field name="effective_from">
							{(field) => (
								<TextFormField
									field={field}
									label="Hiệu lực từ"
									type="date"
									required
								/>
							)}
						</form.Field>
						<form.Field name="effective_to">
							{(field) => (
								<TextFormField
									field={field}
									label="Hiệu lực đến trước ngày"
									type="date"
									description="Bỏ trống = không hạn."
								/>
							)}
						</form.Field>
					</div>
					<form.Field name="notes">
						{(field) => (
							<TextareaFormField
								field={field}
								label="Ghi chú"
								maxLength={2000}
								rows={2}
							/>
						)}
					</form.Field>
				</FieldGroup>
			</CardContent>
		</Card>
	);
}
