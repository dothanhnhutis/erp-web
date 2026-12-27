import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { CaseContent, CaseDetail } from "#/api/case-api";
import { OutdatedNotice } from "#/components/common/outdated-notice";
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
import { useDirtyGuard } from "#/features/quality/components/use-doc-form";
import { applyServerErrors } from "#/lib/form-errors";
import { CaseFieldInput } from "./case-field-input";
import {
	type CaseValues,
	caseSchema,
	fieldsOf,
	missingFields,
	toContent,
	toValues,
} from "./fields";
import type { CaseKind } from "./kinds";
import { useCaseMutations, useCreateCase } from "./queries";

export function NewCaseForm({
	kind,
	initial,
}: {
	kind: CaseKind;
	initial: CaseValues;
}) {
	const navigate = useNavigate();
	const create = useCreateCase(kind);
	return (
		<CaseForm
			kind={kind}
			values={toValues(fieldsOf(kind.sections), initial)}
			submitLabel={kind.createLabel}
			saved={`Đã lập ${kind.noun}`}
			onSave={async (content) => {
				const { data } = await create.mutateAsync(content);
				return () => navigate(kind.detail(data.id));
			}}
		/>
	);
}

export function CaseEditor({
	kind,
	doc,
	onDirtyChange,
}: {
	kind: CaseKind;
	doc: CaseDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const { update } = useCaseMutations(kind, doc.id);
	const fields = fieldsOf(kind.sections);
	const [base, setBase] = useState(doc);
	const missing = missingFields(fields, doc);
	return (
		<CaseForm
			kind={kind}
			values={toValues(fields, base)}
			submitLabel={`Lưu ${kind.noun}`}
			saved={`Đã lưu ${kind.noun}`}
			onDirtyChange={onDirtyChange}
			latest={doc.revision > base.revision ? doc : undefined}
			onLoadLatest={() => {
				setBase(doc);
				return toValues(fields, doc);
			}}
			note={
				missing.length > 0
					? `Cần thêm trước khi gửi duyệt: ${missing.join(", ")}.`
					: undefined
			}
			onSave={async (content) => {
				const { data } = await update.mutateAsync({
					revision: base.revision,
					content,
				});
				setBase(data);
				return toValues(fields, data);
			}}
		/>
	);
}

function CaseForm({
	kind,
	values,
	submitLabel,
	saved,
	note,
	latest,
	onLoadLatest,
	onDirtyChange,
	onSave,
}: {
	kind: CaseKind;
	values: CaseValues;
	submitLabel: string;
	saved: string;
	note?: string;
	latest?: CaseDetail;
	onLoadLatest?: () => CaseValues;
	onDirtyChange?: (dirty: boolean) => void;
	onSave: (content: CaseContent) => Promise<CaseValues | (() => unknown)>;
}) {
	const fields = fieldsOf(kind.sections);
	const form = useForm({
		defaultValues: values,
		validators: { onSubmit: caseSchema(fields) },
		onSubmit: async ({ value, formApi }) => {
			try {
				const next = await onSave(toContent(fields, value));
				toast.add({ type: "success", title: saved });
				if (typeof next === "function") await next();
				else formApi.reset(next);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const isDirty = useDirtyGuard(form, onDirtyChange);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			{latest && onLoadLatest && !isSubmitting && (
				<OutdatedNotice
					updatedAt={latest.updated_at}
					onLoadLatest={() => form.reset(onLoadLatest())}
				/>
			)}
			{kind.sections.map((section) => (
				<Card key={section.title}>
					<CardHeader>
						<CardTitle>{section.title}</CardTitle>
						{section.description && (
							<CardDescription>{section.description}</CardDescription>
						)}
					</CardHeader>
					<CardContent className="grid gap-4 sm:grid-cols-2">
						{section.fields.map((def) => (
							<form.Field key={def.name} name={def.name}>
								{(field) => (
									<CaseFieldInput def={def} field={field} form={form} />
								)}
							</form.Field>
						))}
					</CardContent>
				</Card>
			))}
			<div className="flex flex-wrap items-center justify-end gap-3">
				{note && (
					<p className="min-w-0 flex-1 text-sm text-muted-foreground">{note}</p>
				)}
				<Button
					type="submit"
					disabled={isSubmitting || (!!onDirtyChange && !isDirty)}
				>
					{isSubmitting && <Spinner />}
					{submitLabel}
				</Button>
			</div>
		</form>
	);
}
