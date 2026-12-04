import type { AnyFormApi } from "@tanstack/react-form";
import {
	getApiErrorMessage,
	getRetryAfterSeconds,
	isFetchAPIError,
} from "#/api/api";
import type { ApiValidationErrorBody } from "#/api/types";
import { toast } from "#/components/ui/toast";

/**
 * Chuẩn hoá `field.state.meta.errors` (issue của zod hoặc chuỗi lỗi từ server)
 * thành dạng `<FieldError errors={...} />` nhận.
 */
export function toFieldErrors(errors: unknown[]): { message?: string }[] {
	return errors.map((e) =>
		typeof e === "string"
			? { message: e }
			: { message: (e as { message?: string } | undefined)?.message },
	);
}

/** Lấy lỗi theo field từ response 422 `{errors: {field: string[]}}`, nếu có */
export function getValidationErrors(
	error: unknown,
): Record<string, string[]> | null {
	if (!isFetchAPIError<ApiValidationErrorBody>(error)) return null;
	if (error.status !== 422) return null;
	const errors = error.response?.data?.errors;
	return errors && typeof errors === "object" ? errors : null;
}

/** Thông báo lỗi chung cho người dùng, theo loại lỗi */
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

/**
 * Xử lý lỗi từ API sau khi submit form:
 * - 422 có `errors`: gán từng thông báo vào đúng field của form (như lỗi zod).
 *   Field không có trên form thì gộp lại hiển thị bằng toast.
 * - Lỗi khác (`{error}`, mạng, 5xx...): hiện toast.
 */
export function applyServerErrors(
	form: AnyFormApi,
	error: unknown,
	fallback?: string,
): void {
	const fieldErrors = getValidationErrors(error);
	if (!fieldErrors) {
		toast.add({ type: "error", title: getErrorMessage(error, fallback) });
		return;
	}

	const unmatched: string[] = [];
	for (const [field, messages] of Object.entries(fieldErrors)) {
		const message = messages.join(", ");
		if (field in form.fieldInfo) {
			form.setFieldMeta(field, (prev) => ({
				...prev,
				errorMap: { ...prev?.errorMap, onSubmit: message },
			}));
		} else {
			unmatched.push(message);
		}
	}
	if (unmatched.length > 0) {
		toast.add({ type: "error", title: unmatched.join("\n") });
	}
}
