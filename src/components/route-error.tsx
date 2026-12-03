import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import {
	ArrowLeftIcon,
	RefreshCwIcon,
	ServerCrashIcon,
	ShieldAlertIcon,
	WifiOffIcon,
} from "lucide-react";
import React from "react";
import { getApiErrorMessage, isFetchAPIError } from "#/api/api";
import { Button } from "#/components/ui/button";
import { ForbiddenError } from "#/features/auth/guards";

/** Màn hình lỗi mặc định cho route (lỗi trong beforeLoad / loader / render) */
export function RouteError({ error }: ErrorComponentProps) {
	const router = useRouter();
	const [retrying, setRetrying] = React.useState(false);

	const status = isFetchAPIError(error) ? error.status : undefined;
	// Không có status nghĩa là không nhận được response: server tắt, mất mạng, timeout
	const isNetworkError = isFetchAPIError(error) && status === undefined;
	const isForbidden = error instanceof ForbiddenError || status === 403;
	const isNotFound = status === 404;
	const isServerError = (status ?? 0) >= 500;

	const Icon = isNetworkError
		? WifiOffIcon
		: isForbidden
			? ShieldAlertIcon
			: ServerCrashIcon;

	let title = "Đã có lỗi xảy ra";
	let description =
		"Vui lòng thử lại sau. Nếu lỗi vẫn tiếp diễn, hãy liên hệ quản trị viên.";
	if (isNetworkError) {
		title = "Không thể kết nối đến máy chủ";
		description = "Vui lòng kiểm tra kết nối mạng hoặc thử lại sau ít phút.";
	} else if (isForbidden) {
		title = "Bạn không có quyền truy cập";
		description =
			error instanceof ForbiddenError
				? error.message
				: getApiErrorMessage(error, "Liên hệ quản trị viên để được cấp quyền.");
	} else if (isNotFound) {
		title = "Không tìm thấy dữ liệu";
		description = getApiErrorMessage(
			error,
			"Dữ liệu không tồn tại hoặc đã bị xoá.",
		);
	} else if (isServerError) {
		title = "Máy chủ đang gặp sự cố";
	}

	// Lỗi quyền / không tìm thấy: thử lại vô ích → cho quay lại trang trước
	const canRetry = !isForbidden && !isNotFound;

	const retry = async () => {
		setRetrying(true);
		try {
			// Chạy lại beforeLoad/loader của các route hiện tại (gọi lại /me)
			await router.invalidate();
		} finally {
			setRetrying(false);
		}
	};

	return (
		<div className="flex min-h-[60svh] flex-col items-center justify-center gap-4 p-6 text-center">
			<Icon className="size-12 text-muted-foreground" />
			<div className="space-y-1">
				<h1 className="text-xl font-bold">{title}</h1>
				<p className="text-sm text-muted-foreground">{description}</p>
			</div>
			{canRetry ? (
				<Button onClick={retry} disabled={retrying}>
					<RefreshCwIcon className={retrying ? "animate-spin" : undefined} />
					Thử lại
				</Button>
			) : (
				<Button variant="outline" onClick={() => router.history.back()}>
					<ArrowLeftIcon />
					Quay lại
				</Button>
			)}
			{import.meta.env.DEV && error instanceof Error && (
				<pre className="max-w-lg overflow-auto rounded-md bg-muted p-3 text-left text-xs">
					{error.message}
				</pre>
			)}
		</div>
	);
}
