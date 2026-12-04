import type { BomDetail } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import {
	outputItemTypes,
	productionTypeLabels,
	productionTypeOptions,
} from "../constants";
import type { BomForm } from "./bom-editor";

/** Phần đầu công thức: loại SX (chỉ khi tạo), hàng ra, lượng quy chiếu, hiệu suất, hiệu lực */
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
			</CardHeader>
			<CardContent>
				<FieldGroup>
					<div className="grid gap-4 sm:grid-cols-2">
						{bom ? (
							<Field>
								<FieldLabel>Loại sản xuất</FieldLabel>
								<Input
									value={productionTypeLabels[bom.production_type]}
									disabled
								/>
							</Field>
						) : (
							<form.Field
								name="production_type"
								listeners={{ onChange: ({ value }) => onTypeChange(value) }}
							>
								{(field) => (
									<SelectFormField
										field={field}
										label="Loại sản xuất"
										required
										options={productionTypeOptions}
									/>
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
					</div>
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
