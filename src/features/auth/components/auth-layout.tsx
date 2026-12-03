import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, Link2OffIcon } from "lucide-react";
import type React from "react";
import { isFetchAPIError } from "#/api/api";
import logo from "#/assests/images/logo.png";
import { buttonVariants } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";

/** Khung chung cho các trang công khai: đăng nhập, quên / đặt lại mật khẩu, kích hoạt */
export function AuthPage({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
			<div className="w-full max-w-sm">{children}</div>
		</div>
	);
}

export function AuthHeader({
	title,
	description,
}: {
	title: string;
	description?: React.ReactNode;
}) {
	return (
		<div className="flex flex-col items-center gap-2 text-center">
			<img src={logo} alt="logo" className="aspect-square w-40" />
			<h1 className="text-xl font-bold">{title}</h1>
			{description && (
				<p className="text-sm text-balance text-muted-foreground">
					{description}
				</p>
			)}
		</div>
	);
}

export function BackToLoginLink() {
	return (
		<Link to="/" className={buttonVariants({ variant: "outline" })}>
			<ArrowLeftIcon /> Quay lại đăng nhập
		</Link>
	);
}

/** Đang kiểm tra token trong link email */
export function AuthLinkChecking() {
	return (
		<div className="flex flex-col items-center gap-4">
			<Skeleton className="aspect-square w-40" />
			<Skeleton className="h-6 w-48" />
			<Skeleton className="h-9 w-full" />
			<Skeleton className="h-9 w-full" />
		</div>
	);
}

/**
 * Lỗi khi kiểm tra token trong link email: 4xx (422 sai / hết hạn...) = link hỏng.
 * Lỗi mạng, 5xx, 429 thì không phải lỗi của link → cho thử lại.
 */
export function isLinkError(error: unknown) {
	return (
		isFetchAPIError(error) &&
		error.status !== undefined &&
		error.status >= 400 &&
		error.status < 500 &&
		error.status !== 429
	);
}

/** Link trong email sai hoặc hết hạn */
export function AuthLinkInvalid({
	title,
	description,
	action,
}: {
	title: string;
	description: React.ReactNode;
	action?: React.ReactNode;
}) {
	return (
		<div className="flex flex-col items-center gap-4 text-center">
			<Link2OffIcon className="size-12 text-muted-foreground" />
			<div className="space-y-1">
				<h1 className="text-xl font-bold">{title}</h1>
				<p className="text-sm text-balance text-muted-foreground">
					{description}
				</p>
			</div>
			<div className="flex w-full flex-col gap-2">
				{action}
				<BackToLoginLink />
			</div>
		</div>
	);
}
