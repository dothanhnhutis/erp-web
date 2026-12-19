import { useForm, useStore } from "@tanstack/react-form";
import { Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { BomDetail } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import { useDragSort } from "#/components/common/drag-sort";
import { RichTextEditor } from "#/components/common/rich-text/rich-text-editor";
import { Button, buttonVariants } from "#/components/ui/button";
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
import { formatDateTime } from "#/lib/format";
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

function useBomEditorForm(bom: BomDetail | undefined) {
	const navigate = useNavigate();
	const { create } = useCreateBom();
	const { update, replaceContent } = useBomMutations(bom?.id ?? "");

	const [base, setBase] = useState(() => ({ bom, values: toFormValues(bom) }));
	const rebase = (next: BomDetail) => {
		const values = toFormValues(next);
		setBase({ bom: next, values });
		return values;
	};

	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: bomFormSchema },
		onSubmit: async ({ value, formApi }) => {
			try {
				if (!base.bom) {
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
				let saved = base.bom;
				const patch = headerPatch(value, saved);
				const content = toContentInput(value);
				const contentChanged =
					JSON.stringify(content) !== JSON.stringify(contentOf(saved));
				if (Object.keys(patch).length === 0 && !contentChanged) return;
				if (Object.keys(patch).length > 0) {
					saved = (
						await update.mutateAsync({
							revision: saved.revision,
							input: patch,
						})
					).data;
					rebase(saved);
				}
				if (contentChanged)
					saved = (
						await replaceContent.mutateAsync({
							revision: saved.revision,
							input: content,
						})
					).data;
				formApi.reset(rebase(saved));
				toast.add({ type: "success", title: "Đã lưu công thức" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const isDirty = useStore(form.store, (s) => s.isDirty);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const outdated =
		!!bom && !isSubmitting && bom.revision > (base.bom?.revision ?? 0);
	const loadLatest = () => {
		if (bom) form.reset(rebase(bom));
	};
	const adoptSilently = outdated && !isDirty;
	useEffect(() => {
		if (adoptSilently) loadLatest();
	});

	return { form, isDirty, outdated: outdated && isDirty, loadLatest };
}

export type BomForm = ReturnType<typeof useBomEditorForm>["form"];

export function BomEditor({
	bom,
	onDirtyChange,
}: {
	bom?: BomDetail;
	onDirtyChange?: (dirty: boolean) => void;
}) {
	const { form, isDirty, outdated, loadLatest } = useBomEditorForm(bom);

	useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

	useBlocker({
		shouldBlockFn: () =>
			form.state.isDirty &&
			!form.state.isSubmitting &&
			!window.confirm("Công thức có thay đổi chưa lưu. Rời trang?"),
		enableBeforeUnload: () => form.state.isDirty,
	});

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
			form.setFieldValue("phases", [{ key, code: "A" }]);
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
		form.pushFieldValue("phases", { key, code: nextPhaseCode(phases) });
		form.pushFieldValue("lines", emptyLine(key));
	};

	const phaseSort = useDragSort((from, to) =>
		form.moveFieldValues("phases", from, to),
	);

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
			{bom && outdated && (
				<div
					role="alert"
					className="sticky top-18 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
				>
					<div className="min-w-0 flex-1">
						<p className="font-medium">
							Công thức đã có bản mới lúc {formatDateTime(bom.updated_at)}
						</p>
						<p>
							Phần bạn đang sửa vẫn còn trên màn hình nhưng chưa lưu được. Mở
							bản mới để đối chiếu, rồi tải bản mới và sửa lại.
						</p>
					</div>
					<div className="flex flex-wrap gap-2">
						<Link
							to="/boms/$bomId"
							params={{ bomId: bom.id }}
							target="_blank"
							className={buttonVariants({ variant: "outline", size: "sm" })}
						>
							Xem bản mới ở thẻ khác
						</Link>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => {
								if (window.confirm("Bỏ phần đang sửa và tải bản mới?"))
									loadLatest();
							}}
						>
							Bỏ phần đang sửa, tải bản mới
						</Button>
					</div>
				</div>
			)}

			<BomHeaderCard form={form} bom={bom} onTypeChange={changeType} />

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
												drag={phaseSort.itemProps(i)}
												handle={phaseSort.handleProps(i)}
												{...phaseSort.state(i)}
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
						</Card>
					);
				}}
			</form.Subscribe>

			<Card>
				<CardHeader>
					<CardTitle>Mô tả quy trình sản xuất</CardTitle>
					<CardDescription>
						Các bước thực hiện, điều kiện nhiệt độ, tốc độ khuấy, thời gian… Lưu
						cùng công thức; khi phát lệnh sản xuất, lệnh giữ lại bản mô tả lúc
						đó.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form.Field name="process_doc">
						{(field) => (
							<RichTextEditor
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								onBlur={field.handleBlur}
								placeholder="Nhập mô tả quy trình sản xuất..."
							/>
						)}
					</form.Field>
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
									disabled={(!!bom && !isDirty) || outdated || isSubmitting}
								>
									{isSubmitting && <Spinner />}
									{bom ? "Lưu công thức" : "Tạo công thức nháp"}
								</Button>
							</>
						)}
					</form.Subscribe>
				</CardFooter>
			</Card>
		</form>
	);
}
