import type { AnyFormApi } from "@tanstack/react-form";
import {
	getApiErrorMessage,
	getRetryAfterSeconds,
	isFetchAPIError,
} from "#/api/api";
import type { ApiValidationErrorBody } from "#/api/types";
import { toast } from "#/components/ui/toast";

export function toFieldErrors(errors: unknown[]): { message?: string }[] {
	return errors.map((e) =>
		typeof e === "string"
			? { message: e }
			: { message: (e as { message?: string } | undefined)?.message },
	);
}

export function getValidationErrors(
	error: unknown,
): Record<string, string[]> | null {
	if (!isFetchAPIError<ApiValidationErrorBody>(error)) return null;
	if (error.status !== 422) return null;
	const errors = error.response?.data?.errors;
	return errors && typeof errors === "object" ? errors : null;
}

export function getErrorMessage(
	error: unknown,
	fallback = "Đã có lỗi xảy ra, vui lòng thử lại",
): string {
	if (isFetchAPIError(error)) {
		if (error.status === undefined) return "Không thể kết nối đến máy chủ";
		if (error.status === 403)
			return getApiErrorMessage(
				error,
				"Bạn không có quyền thực hiện thao tác này",
			);
		if (error.status === 429) {
			const message = getApiErrorMessage(
				error,
				"Bạn thao tác quá nhiều lần, vui lòng thử lại sau",
			);
			const seconds = getRetryAfterSeconds(error);
			if (!seconds) return message;
			const wait =
				seconds >= 60 ? `${Math.ceil(seconds / 60)} phút` : `${seconds} giây`;
			return `${message} (thử lại sau ${wait})`;
		}
	}
	return getApiErrorMessage(error, fallback);
}

const arrayLabels: Record<string, string> = { lines: "Dòng", phases: "Pha" };

export function describeFieldError(field: string, messages: string[]) {
	const message = messages.join(", ");
	const match = /^(\w+)\[(\d+)\]/.exec(field);
	if (!match) return message;
	return `${arrayLabels[match[1]] ?? "Mục"} ${Number(match[2]) + 1}: ${message}`;
}

export function applyServerErrors(
	form: AnyFormApi,
	error: unknown,
	fallback?: string,
): void {
	const fieldErrors = getValidationErrors(error);
	if (!fieldErrors || Object.keys(fieldErrors).length === 0) {
		toast.add({ type: "error", title: getErrorMessage(error, fallback) });
		return;
	}

	const unmatched: string[] = [];
	for (const [field, messages] of Object.entries(fieldErrors)) {
		const message = messages.join(", ");
		if (!field.includes("[") && field in form.fieldInfo) {
			form.setFieldMeta(field, (prev) => ({
				...prev,
				errorMap: { ...prev?.errorMap, onSubmit: message },
			}));
		} else {
			unmatched.push(describeFieldError(field, messages));
		}
	}
	if (unmatched.length > 0) {
		toast.add({ type: "error", title: unmatched.join("\n") });
	}
}
