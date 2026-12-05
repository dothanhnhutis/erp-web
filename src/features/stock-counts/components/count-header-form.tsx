import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type {
	StockCountDetail,
	UpdateStockCountInput,
} from "#/api/stock-count-api";
import type { Location, Zone } from "#/api/warehouse-api";
import { CardForm } from "#/components/common/card-form";
import { FormField, TextareaFormField } from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	BinCombobox,
	type BinOption,
	LocationCombobox,
	ZoneCombobox,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors } from "#/lib/form-errors";
import { optionalTextSchema } from "#/lib/master-data";
import { useCountMutations, useCreateCount } from "../hooks";

type Ref = { id: string; code: string; name: string };

const schema = z
	.object({
		location: z.custom<Ref | null>().refine((v) => !!v, "Vui lòng chọn kho"),
		zone: z.custom<Ref | null>(),
		bin: z.custom<BinOption | null>(),
		notes: optionalTextSchema(2000, "Ghi chú"),
	})
	.refine((v) => !v.bin || !!v.zone, {
		path: ["bin"],
		message: "Kiểm kê một vị trí phải chọn cả khu vực của vị trí đó",
	});

/** Phạm vi đang lưu của phiếu → giá trị ô chọn (chỉ cần mã / tên để hiển thị) */
function scopeOf(count: StockCountDetail | undefined) {
	if (!count) return { location: null, zone: null, bin: null };
	const bin: BinOption | null =
		count.bin && count.zone
			? {
					id: count.bin.id,
					code: count.bin.code,
					name: count.bin.name,
					// Không dùng tới (ô chọn không lọc theo loại vị trí)
					bin_type: "PRESERVATION",
					zone: { id: count.zone.id, code: count.zone.code },
					location: { id: count.location.id, code: count.location.code },
					is_usable: count.bin.is_active,
				}
			: null;
	return { location: count.location, zone: count.zone, bin };
}

/**
 * Phạm vi + ghi chú của phiếu kiểm kê. Không có `count` = tạo phiếu nháp. Chỉ phiếu nháp sửa được;
 * đổi phạm vi gửi lại đủ kho / khu vực / vị trí.
 */
export function CountHeaderForm({ count }: { count?: StockCountDetail }) {
	const navigate = useNavigate();
	const canSave = usePermission(
		count ? "STOCK_COUNT_UPDATE" : "STOCK_COUNT_CREATE",
	);
	const create = useCreateCount();
	const { update } = useCountMutations(count?.id ?? "");
	const editable = canSave && (!count || count.status === "DRAFT");
	const initial = scopeOf(count);

	const form = useForm({
		defaultValues: {
			location: initial.location as Ref | null,
			zone: initial.zone as Ref | null,
			bin: initial.bin,
			notes: count?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const scope = {
				location_id: (value.location as Ref).id,
				zone_id: value.zone?.id,
				storage_bin_id: value.bin?.id,
			};
			const notes = value.notes.trim();
			try {
				if (!count) {
					const { data } = await create.mutateAsync({
						...scope,
						notes: notes || null,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.count_number}`,
						description:
							"Bấm “Bắt đầu đếm” khi sẵn sàng: hệ thống khoá các vị trí và chụp tồn sổ.",
					});
					await navigate({
						to: "/stock-counts/$countId",
						params: { countId: data.id },
						replace: true,
					});
					return;
				}
				const patch: UpdateStockCountInput = {};
				if (
					scope.location_id !== count.location.id ||
					(scope.zone_id ?? null) !== (count.zone?.id ?? null) ||
					(scope.storage_bin_id ?? null) !== (count.bin?.id ?? null)
				)
					Object.assign(patch, scope);
				if (notes !== (count.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (count && !editable)
		return (
			<InfoCard
				title="Phạm vi kiểm kê"
				items={[
					{
						label: "Kho",
						value: `${count.location.code} — ${count.location.name}`,
					},
					{
						label: "Khu vực",
						value: count.zone
							? `${count.zone.code} — ${count.zone.name}`
							: "Cả kho",
					},
					{
						label: "Vị trí",
						value: count.bin
							? `${count.bin.code} — ${count.bin.name}`
							: "Mọi vị trí",
					},
					{ label: "Ghi chú", value: count.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Phạm vi kiểm kê</CardTitle>
				<CardDescription>
					Cả kho, một khu vực hoặc một vị trí. Khi bắt đầu đếm, các vị trí trong
					phạm vi bị khoá (không nhập / xuất / chuyển được) cho tới khi ghi sổ
					hoặc huỷ phiếu.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Subscribe
							selector={(s) => [s.values.location, s.values.zone] as const}
						>
							{([location, zone]) => (
								<div className="grid gap-4 sm:grid-cols-3">
									<form.Field
										name="location"
										listeners={{
											onChange: () => {
												form.setFieldValue("zone", null);
												form.setFieldValue("bin", null);
											},
										}}
									>
										{(field) => (
											<FormField field={field} label="Kho" required>
												<LocationCombobox
													id={field.name}
													value={field.state.value as Location | null}
													onChange={field.handleChange}
													usableOnly
													disabled={!editable}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
									<form.Field
										name="zone"
										listeners={{
											onChange: () => form.setFieldValue("bin", null),
										}}
									>
										{(field) => (
											<FormField
												field={field}
												label="Khu vực"
												description="Bỏ trống: cả kho."
											>
												<ZoneCombobox
													id={field.name}
													value={field.state.value as Zone | null}
													onChange={field.handleChange}
													locationId={location?.id}
													usableOnly
													clearable
													disabled={!editable || !location}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
									<form.Field name="bin">
										{(field) => (
											<FormField
												field={field}
												label="Vị trí"
												description="Bỏ trống: cả khu vực."
											>
												<BinCombobox
													id={field.name}
													value={field.state.value}
													onChange={field.handleChange}
													locationId={location?.id}
													zoneId={zone?.id}
													clearable
													disabled={!editable || !zone}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
								</div>
							)}
						</form.Subscribe>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
									disabled={!editable}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				{editable && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									{count && (
										<Button
											variant="outline"
											disabled={!isDirty || isSubmitting}
											onClick={() => form.reset()}
										>
											Hoàn tác
										</Button>
									)}
									<Button
										type="submit"
										disabled={(!!count && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{count ? "Lưu thay đổi" : "Tạo phiếu nháp"}
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</CardForm>
		</Card>
	);
}
