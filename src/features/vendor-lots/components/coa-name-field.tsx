import type { AnyFieldApi, AnyFormApi } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { TextFormField } from "#/components/common/form-fields";
import { nextCoaName } from "../coa-name";
import { coaNameSuggestionQueryOptions } from "../queries";

export function useCoaNameSuggestion({
	form,
	name,
	itemId,
	vendorId,
	active,
	autofill,
}: {
	form: AnyFormApi;
	name: string;
	itemId: string | undefined;
	vendorId: string | undefined;
	active: boolean;
	autofill: boolean;
}) {
	const enabled = active && !!itemId;
	const query = useQuery({
		...coaNameSuggestionQueryOptions(itemId ?? "", vendorId),
		enabled,
	});
	const suggested = (enabled && query.data) || "";
	const autoFilled = useRef("");

	useEffect(() => {
		if (!active || !autofill) return;
		const next = nextCoaName(
			form.getFieldValue(name) ?? "",
			autoFilled.current,
			suggested,
		);
		autoFilled.current = suggested;
		if (next !== null) form.setFieldValue(name, next);
	}, [form, name, active, autofill, suggested]);

	return suggested;
}

export function CoaNameField({
	field,
	suggested,
	disabled,
}: {
	field: AnyFieldApi;
	suggested: string;
	disabled?: boolean;
}) {
	const canUse =
		!disabled && !!suggested && field.state.value.trim() !== suggested;
	return (
		<TextFormField
			field={field}
			label="Tên trên COA"
			maxLength={255}
			disabled={disabled}
			description={
				canUse ? (
					<button
						type="button"
						className="text-left break-words underline underline-offset-4 hover:text-foreground"
						onClick={() => field.handleChange(suggested)}
					>
						Dùng tên đã biết: {suggested}
					</button>
				) : (
					"In trong bảng kiểm nhập nguyên liệu. QC duyệt lô rồi thì tên bị khoá."
				)
			}
		/>
	);
}
