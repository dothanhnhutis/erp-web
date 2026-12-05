import type React from "react";
import { cn } from "#/lib/utils";

/**
 * Form nằm trong `<Card>`: giữ khoảng cách giữa CardHeader / CardContent / CardFooter (Card tạo
 * khoảng cách bằng `gap` cho con trực tiếp — bọc `<form>` thường làm mất khoảng cách đó).
 * Tự chặn submit mặc định của trình duyệt rồi gọi `onSubmit`.
 */
export function CardForm({
	onSubmit,
	className,
	children,
	...props
}: Omit<React.ComponentProps<"form">, "onSubmit"> & {
	onSubmit: () => void;
}) {
	return (
		<form
			{...props}
			className={cn("flex flex-col gap-(--card-spacing)", className)}
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				onSubmit();
			}}
		>
			{children}
		</form>
	);
}
