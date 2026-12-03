import { Badge } from "#/components/ui/badge";
import { cn } from "#/lib/utils";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

const toneClass: Record<StatusTone, string> = {
	neutral: "bg-secondary text-secondary-foreground",
	info: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
	success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
	warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
	danger: "bg-destructive/10 text-destructive dark:bg-destructive/20",
};

export type StatusMap<S extends string> = Record<
	S,
	{ label: string; tone: StatusTone }
>;

/**
 * Hiển thị enum trạng thái của BE bằng nhãn tiếng Việt + màu.
 * Mỗi module khai báo map của mình, vd:
 * `const userStatus: StatusMap<UserStatus> = { ACTIVE: { label: "Hoạt động", tone: "success" }, ... }`
 */
export function StatusBadge<S extends string>({
	status,
	map,
	className,
}: {
	status: S;
	map: StatusMap<S>;
	className?: string;
}) {
	const entry = map[status] ?? { label: status, tone: "neutral" as const };
	return (
		<Badge className={cn(toneClass[entry.tone], className)}>
			{entry.label}
		</Badge>
	);
}

const activeMap: StatusMap<"on" | "off" | "parent_off"> = {
	on: { label: "Đang dùng", tone: "success" },
	off: { label: "Đã tắt", tone: "neutral" },
	parent_off: { label: "Cấp trên đã tắt", tone: "warning" },
};

/**
 * Trạng thái bật/tắt của bản ghi danh mục.
 * `usable = false` khi bản ghi bật nhưng cấp trên (kho / khu vực) đang tắt.
 */
export function ActiveBadge({
	active,
	usable = active,
	className,
}: {
	active: boolean;
	usable?: boolean;
	className?: string;
}) {
	const status = !active ? "off" : usable ? "on" : "parent_off";
	return <StatusBadge status={status} map={activeMap} className={className} />;
}
