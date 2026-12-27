import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import * as z from "zod";
import type {
	TestReportContent,
	TestReportDetail,
	TestResultLine,
} from "#/api/quality-api";
import {
	CellField,
	CellInput,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
} from "#/lib/master-data";
import { criterionLimit, judgeValue, testResultMap } from "../constants";
import { useReportMutations } from "../hooks";
import { useDirtyGuard } from "./use-doc-form";

type ResultValues = {
	line_no: number;
	value: string;
	observed: string;
	passed: boolean | null;
};

const text = (v: string | null) => v ?? "";
const orNull = (v: string) => v.trim() || null;

const toValues = (r: TestReportDetail) => ({
	sampled_on: text(r.sampled_on),
	sampled_by: text(r.sampled_by),
	sample_qty: text(r.sample_qty),
	tested_on: text(r.tested_on),
	lab_name: text(r.lab_name),
	lab_report_no: text(r.lab_report_no),
	notes: text(r.notes),
	results: r.results.map(
		(x): ResultValues => ({
			line_no: x.line_no,
			value: text(x.value),
			observed: text(x.observed),
			passed: x.kind === "QUALITATIVE" ? x.passed : null,
		}),
	),
});
type Values = ReturnType<typeof toValues>;

const toInput = (v: Values): TestReportContent => ({
	sampled_on: v.sampled_on || null,
	sampled_by: orNull(v.sampled_by),
	sample_qty: orNull(v.sample_qty),
	tested_on: v.tested_on || null,
	lab_name: orNull(v.lab_name),
	lab_report_no: orNull(v.lab_report_no),
	notes: orNull(v.notes),
	results: v.results.map((r) => ({
		line_no: r.line_no,
		value: normalizeDecimal(r.value) || null,
		observed: orNull(r.observed),
		passed: r.passed,
	})),
});

const pastDate = (label: string) =>
	z.string().refine((v) => !v || v <= todayVN(), `${label} không sau hôm nay`);

const schema = z
	.object({
		sampled_on: pastDate("Ngày lấy mẫu"),
		sampled_by: optionalTextSchema(255, "Người lấy mẫu"),
		sample_qty: optionalTextSchema(100, "Lượng mẫu"),
		tested_on: pastDate("Ngày kiểm"),
		lab_name: optionalTextSchema(255, "Nơi kiểm nghiệm"),
		lab_report_no: optionalTextSchema(100, "Số phiếu của nơi kiểm nghiệm"),
		notes: optionalTextSchema(2000, "Ghi chú"),
		results: z.array(
			z.object({
				line_no: z.number(),
				value: z
					.string()
					.refine(
						(v) =>
							!normalizeDecimal(v) ||
							isValidDecimal(v, { scale: 6, intDigits: 12, allowZero: true }),
						"Số không hợp lệ",
					),
				observed: optionalTextSchema(500, "Ghi nhận"),
				passed: z.boolean().nullable(),
			}),
		),
	})
	.refine((v) => !v.sampled_on || !v.tested_on || v.tested_on >= v.sampled_on, {
		path: ["tested_on"],
		message: "Ngày kiểm không trước ngày lấy mẫu",
	});

function useReportForm(report: TestReportDetail) {
	const { update } = useReportMutations(report.id);
	const [base, setBase] = useState(() => ({
		revision: report.revision,
		values: toValues(report),
	}));
	const rebase = (next: TestReportDetail) => {
		const values = toValues(next);
		setBase({ revision: next.revision, values });
		return values;
	};
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			try {
				const { data } = await update.mutateAsync({
					revision: base.revision,
					input: toInput(value),
				});
				formApi.reset(rebase(data));
				toast.add({ type: "success", title: "Đã lưu phiếu kiểm nghiệm" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const loadLatest = () => form.reset(rebase(report));
	return { form, revision: base.revision, loadLatest };
}

type ReportForm = ReturnType<typeof useReportForm>["form"];

export function ReportEditor({
	report,
	onDirtyChange,
}: {
	report: TestReportDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const { form, revision, loadLatest } = useReportForm(report);
	const isDirty = useDirtyGuard(form, onDirtyChange);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const outdated = !isSubmitting && report.revision > revision;

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			{outdated && (
				<OutdatedNotice
					updatedAt={report.updated_at}
					onLoadLatest={loadLatest}
				/>
			)}
			<Card>
				<CardHeader>
					<CardTitle>Lấy mẫu và nơi kiểm</CardTitle>
					{report.sampling && (
						<CardDescription className="whitespace-pre-line">
							Cách lấy mẫu theo tiêu chuẩn: {report.sampling}
						</CardDescription>
					)}
				</CardHeader>
				<CardContent className="grid gap-4 sm:grid-cols-2">
					<form.Field name="sampled_on">
						{(field) => (
							<TextFormField
								field={field}
								label="Ngày lấy mẫu"
								type="date"
								max={todayVN()}
							/>
						)}
					</form.Field>
					<form.Field name="sampled_by">
						{(field) => (
							<TextFormField
								field={field}
								label="Người lấy mẫu"
								maxLength={255}
							/>
						)}
					</form.Field>
					<form.Field name="sample_qty">
						{(field) => (
							<TextFormField
								field={field}
								label="Lượng mẫu"
								maxLength={100}
								placeholder="Vd: 200 g, lấy từ 3 thùng"
							/>
						)}
					</form.Field>
					<form.Field name="tested_on">
						{(field) => (
							<TextFormField
								field={field}
								label="Ngày kiểm"
								type="date"
								max={todayVN()}
							/>
						)}
					</form.Field>
					<form.Field name="lab_name">
						{(field) => (
							<TextFormField
								field={field}
								label="Nơi kiểm nghiệm"
								maxLength={255}
								placeholder="Bỏ trống nếu nhà máy tự kiểm"
							/>
						)}
					</form.Field>
					<form.Field name="lab_report_no">
						{(field) => (
							<TextFormField
								field={field}
								label="Số phiếu của nơi kiểm nghiệm"
								maxLength={100}
							/>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Kết quả từng chỉ tiêu</CardTitle>
					<CardDescription>
						Nhập đủ mọi chỉ tiêu mới gửi duyệt được. Có một chỉ tiêu không đạt
						thì cả phiếu không đạt.
					</CardDescription>
				</CardHeader>
				<CardContent className="divide-y">
					{report.results.map((line, i) => (
						<ResultRow key={line.line_no} form={form} line={line} index={i} />
					))}
				</CardContent>
			</Card>

			<Card>
				<CardContent>
					<form.Field name="notes">
						{(field) => (
							<TextareaFormField
								field={field}
								label="Ghi chú"
								rows={3}
								maxLength={2000}
							/>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<div className="flex justify-end">
				<Button type="submit" disabled={isSubmitting || !isDirty}>
					{isSubmitting && <Spinner />}
					Lưu kết quả
				</Button>
			</div>
		</form>
	);
}

function ResultRow({
	form,
	line,
	index,
}: {
	form: ReportForm;
	line: TestResultLine;
	index: number;
}) {
	return (
		<div className="grid gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem] md:items-center">
			<div className="min-w-0 text-sm">
				<div className="font-medium">
					{line.line_no}. {line.name}
				</div>
				<div>Yêu cầu: {criterionLimit(line)}</div>
				{line.method && (
					<div className="text-xs text-muted-foreground">{line.method}</div>
				)}
			</div>
			{line.kind === "NUMERIC" ? (
				<>
					<form.Field name={`results[${index}].value`}>
						{(field) => (
							<CellInput
								field={field}
								inputMode="decimal"
								placeholder={line.unit ? `Kết quả (${line.unit})` : "Kết quả"}
								aria-label={`Kết quả ${line.name}`}
							/>
						)}
					</form.Field>
					<form.Subscribe selector={(s) => s.values.results[index]?.value}>
						{(value) => {
							const passed = judgeValue(line, normalizeDecimal(value ?? ""));
							return passed === null ? (
								<span className="text-sm text-muted-foreground">Chưa nhập</span>
							) : (
								<span>
									<StatusBadge
										status={passed ? "PASS" : "FAIL"}
										map={testResultMap}
									/>
								</span>
							);
						}}
					</form.Subscribe>
				</>
			) : (
				<>
					<form.Field name={`results[${index}].observed`}>
						{(field) => (
							<CellInput
								field={field}
								maxLength={500}
								placeholder="Ghi nhận thực tế"
								aria-label={`Ghi nhận ${line.name}`}
							/>
						)}
					</form.Field>
					<form.Field name={`results[${index}].passed`}>
						{(field) => (
							<CellField field={field} className="flex gap-1">
								{[true, false].map((passed) => (
									<Button
										key={String(passed)}
										type="button"
										size="sm"
										variant={
											field.state.value === passed
												? passed
													? "default"
													: "destructive"
												: "outline"
										}
										aria-pressed={field.state.value === passed}
										aria-label={`${line.name}: ${passed ? "Đạt" : "Không đạt"}`}
										onClick={() =>
											field.handleChange(
												field.state.value === passed ? null : passed,
											)
										}
									>
										{passed ? "Đạt" : "Không đạt"}
									</Button>
								))}
							</CellField>
						)}
					</form.Field>
				</>
			)}
		</div>
	);
}
