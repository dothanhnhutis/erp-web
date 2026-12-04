import { cn } from "#/lib/utils";

/** Một cặp nhãn / giá trị trong khối thông tin chỉ đọc (đặt trong `<dl>`) */
export function InfoItem({
	label,
	children,
	className,
}: {
	label: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("min-w-0", className)}>
			<dt className="text-xs text-muted-foreground">{label}</dt>
			<dd className="mt-0.5 break-words">{children}</dd>
		</div>
	);
}
