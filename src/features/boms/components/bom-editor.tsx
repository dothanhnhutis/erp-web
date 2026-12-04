import { useForm, useStore } from "@tanstack/react-form";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useEffect } from "react";
import type { BomDetail } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldError } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { normalizeDecimal } from "#/lib/master-data";
import {
	type BomFormValues,
	bomFormSchema,
	contentOf,
	emptyLine,
	headerPatch,
	newKey,
	nextPhaseCode,
	toContentInput,
	toFormValues,
} from "../bom-form";
import { MAX_PHASES, outputItemTypes, percentToRate } from "../constants";
import { useBomMutations, useCreateBom } from "../hooks";
import { BomHeaderCard } from "./bom-header-card";
import { PackagingLines, PhaseSection } from "./bom-lines";

/** Form soạn công thức: tạo mới (POST cả khối) hoặc sửa nháp (PATCH phần đầu + PUT nội dung) */
function useBomEditorForm(bom: BomDetail | undefined) {
	const navigate = useNavigate();
	const { create } = useCreateBom();
	const { update, replaceContent } = useBomMutations(bom?.id ?? "");

	const form = useForm({
		defaultValues: toFormValues(bom),
		validators: { onSubmit: bomFormSchema },
		onSubmit: async ({ value, formApi }) => {
			try {
				if (!bom) {
					const item = value.item as NonNullable<BomFormValues["item"]>;
					const { data } = await create.mutateAsync({
						item_id: item.id,
						production_type: value.production_type,
						output_qty: normalizeDecimal(value.output_qty),
						uom_id: value.uom_id || undefined,
						yield_rate: percentToRate(value.yield_pct),
						effective_from: value.effective_from,
						effective_to: value.effective_to || null,
						notes: value.notes.trim() || null,
						...toContentInput(value),
					});
					toast.add({
						type: "success",
						title: `Đã tạo công thức ${data.item.code} v${data.version}`,
						description: "Kiểm tra lại rồi gửi duyệt.",
					});
					formApi.reset(value);
					await navigate({
						to: "/boms/$bomId",
						params: { bomId: data.id },
						replace: true,
					});
					return;
				}
				const patch = headerPatch(value, bom);
				const content = toContentInput(value);
				const contentChanged =
					JSON.stringify(content) !== JSON.stringify(contentOf(bom));
				if (Object.keys(patch).length === 0 && !contentChanged) return;
				if (Object.keys(patch).length > 0) await update.mutateAsync(patch);
				if (contentChanged) await replaceContent.mutateAsync(content);
				formApi.reset(value);
				toast.add({ type: "success", title: "Đã lưu công thức" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return form;
}

export type BomForm = ReturnType<typeof useBomEditorForm>;

/**
 * Soạn công thức: phần đầu + pha + dòng thành phần, lưu một lần. Không có `bom` = tạo mới;
 * có `bom` (nháp chưa gửi duyệt) = chỉ gửi phần đã đổi.
 * Pha chế: mỗi pha một bảng dòng; chiết rót: một bảng, không pha.
 */
export function BomEditor({
	bom,
	onDirtyChange,
}: {
	bom?: BomDetail;
	/** Báo trang ngoài khi có / hết thay đổi chưa lưu (vd khoá nút gửi duyệt) */
	onDirtyChange?: (dirty: boolean) => void;
}) {
	const form = useBomEditorForm(bom);

	const isDirty = useStore(form.store, (s) => s.isDirty);
	useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

	// Rời trang khi còn thay đổi chưa lưu → hỏi lại
	useBlocker({
		shouldBlockFn: () =>
			form.state.isDirty &&
			!form.state.isSubmitting &&
			!window.confirm("Công thức có thay đổi chưa lưu. Rời trang?"),
		enableBeforeUnload: () => form.state.isDirty,
	});

	/** Đổi loại sản xuất (chỉ khi tạo): chiết rót bỏ pha; pha chế gom mọi dòng vào pha A */
	const changeType = (type: ProductionType) => {
		const { lines, item } = form.state.values;
		if (type === "PACKAGING") {
			form.setFieldValue("phases", []);
			form.setFieldValue(
				"lines",
				lines.map((l) => ({ ...l, phase_key: null })),
			);
		} else {
			const key = newKey();
			form.setFieldValue("phases", [
				{ key, code: "A", name: "", instructions: "" },
			]);
			form.setFieldValue(
				"lines",
				lines.map((l) => ({ ...l, phase_key: key })),
			);
		}
		if (item && !outputItemTypes[type].includes(item.item_type))
			form.setFieldValue("item", null);
	};

	const addPhase = () => {
		const { phases } = form.state.values;
		const key = newKey();
		form.pushFieldValue("phases", {
			key,
			code: nextPhaseCode(phases),
			name: "",
			instructions: "",
		});
		form.pushFieldValue("lines", emptyLine(key));
	};

	const removePhase = (index: number) => {
		const { phases, lines } = form.state.values;
		const key = phases[index].key;
		form.setFieldValue(
			"lines",
			lines.filter((l) => l.phase_key !== key),
		);
		form.removeFieldValue("phases", index);
	};

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			<BomHeaderCard form={form} bom={bom} onTypeChange={changeType} />

			{/* Vẽ lại khi đổi loại / thêm, xoá, đổi thứ tự pha hoặc dòng */}
			<form.Subscribe
				selector={(s) =>
					[
						s.values.production_type,
						s.values.phases.map((p) => p.key).join(","),
						s.values.lines.map((l) => `${l.key}:${l.phase_key}`).join(","),
					].join("|")
				}
			>
				{() => {
					const { production_type: type, phases } = form.state.values;
					return (
						<Card>
							<CardHeader>
								<CardTitle>Thành phần</CardTitle>
								<CardDescription>
									{type === "COMPOUNDING"
										? "Chia theo pha, thực hiện theo thứ tự từ trên xuống. Nguyên liệu, dung môi hoặc bán thành phẩm."
										: "Bán thành phẩm (ít nhất một dòng) và bao bì; không chia pha."}{" "}
									Định mức tính cho lượng quy chiếu, theo đơn vị đã chọn.
								</CardDescription>
								<form.Field name="lines">
									{(field) => (
										<FieldError
											errors={toFieldErrors(field.state.meta.errors)}
										/>
									)}
								</form.Field>
								<form.Field name="phases">
									{(field) => (
										<FieldError
											errors={toFieldErrors(field.state.meta.errors)}
										/>
									)}
								</form.Field>
							</CardHeader>
							<CardContent className="space-y-6">
								{type === "PACKAGING" ? (
									<PackagingLines form={form} />
								) : (
									<>
										{phases.map((phase, i) => (
											<PhaseSection
												key={phase.key}
												form={form}
												phase={phase}
												index={i}
												count={phases.length}
												onRemove={() => removePhase(i)}
											/>
										))}
										<Button
											type="button"
											variant="outline"
											disabled={phases.length >= MAX_PHASES}
											onClick={addPhase}
										>
											<PlusIcon />
											Thêm pha
										</Button>
									</>
								)}
							</CardContent>
							<CardFooter className="justify-end gap-2">
								<form.Subscribe
									selector={(s) => [s.isDirty, s.isSubmitting] as const}
								>
									{([isDirty, isSubmitting]) => (
										<>
											{bom && (
												<Button
													type="button"
													variant="outline"
													disabled={!isDirty || isSubmitting}
													onClick={() => form.reset()}
												>
													Hoàn tác
												</Button>
											)}
											<Button
												type="submit"
												disabled={(!!bom && !isDirty) || isSubmitting}
											>
												{isSubmitting && <Spinner />}
												{bom ? "Lưu công thức" : "Tạo công thức nháp"}
											</Button>
										</>
									)}
								</form.Subscribe>
							</CardFooter>
						</Card>
					);
				}}
			</form.Subscribe>
		</form>
	);
}
