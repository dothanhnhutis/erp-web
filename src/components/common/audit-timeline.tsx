import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { formatDateTime, userName } from "#/lib/format";
import { cn } from "#/lib/utils";
import { StatusBadge, type StatusTone } from "./status-badge";

// Mọi thẻ lịch sử dùng chung một kiểu (theo "Lịch sử QC" của lô): đường kẻ dọc có chấm, mỗi mốc
// là badge màu + người · thời điểm + ghi chú / lý do, mốc mới nhất ở trên.

type Actor = { username: string | null; email: string };

export type AuditEvent = {
	label: string;
	by: Actor;
	at: string;
	/** Lý do (huỷ, trả lại...) */
	note?: string | null;
	/** Màu badge: duyệt / ghi sổ = success, huỷ / trả lại = danger... (mặc định neutral) */
	tone?: StatusTone;
};

/** Một mốc lịch sử; chưa xảy ra (thiếu người hoặc thời điểm) → `null` (bị bỏ qua) */
export function auditEvent(
	label: string,
	by: Actor | null | undefined,
	at: string | null | undefined,
	options: { note?: string | null; tone?: StatusTone } = {},
): AuditEvent | null {
	return by && at ? { label, by, at, ...options } : null;
}

/** Badge cho một mốc (nhãn + màu tự đặt, không theo enum trạng thái) */
export function EventBadge({
	label,
	tone = "neutral",
}: {
	label: string;
	tone?: StatusTone;
}) {
	return <StatusBadge status="x" map={{ x: { label, tone } }} />;
}

/** Khung dòng thời gian: đường kẻ dọc bên trái, mỗi `TimelineItem` một chấm */
export function Timeline({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<ol className={cn("relative space-y-4 border-l pl-4", className)}>
			{children}
		</ol>
	);
}

/**
 * Một mốc: `title` (badge, có thể nhiều badge như `A → B`), người làm · thời điểm, ghi chú.
 * `notePrefix`: chữ đứng trước ghi chú (vd "Lý do: ").
 */
export function TimelineItem({
	title,
	by,
	at,
	note,
	notePrefix,
}: {
	title: ReactNode;
	by: Actor;
	at: string;
	note?: string | null;
	notePrefix?: string;
}) {
	return (
		<li className="text-sm">
			<span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-background bg-muted-foreground/40" />
			<div className="flex flex-wrap items-center gap-1.5">{title}</div>
			<div className="mt-1 text-xs text-muted-foreground">
				{userName(by)} · {formatDateTime(at)}
			</div>
			{note && (
				<div className="mt-1 rounded-xl bg-muted/50 px-3 py-2 text-xs whitespace-pre-line">
					{notePrefix}
					{note}
				</div>
			)}
		</li>
	);
}

/** Thẻ lịch sử: tiêu đề + dòng thời gian (+ nội dung thêm, dòng cập nhật cuối) */
export function HistoryCard({
	title = "Lịch sử",
	children,
	footer,
	updatedAt,
}: {
	title?: string;
	children: ReactNode;
	/** Nội dung thêm dưới dòng thời gian (vd lý do trả lại gần nhất) */
	footer?: ReactNode;
	updatedAt?: string;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				{children}
				{footer}
				{updatedAt && (
					<p className="text-xs text-muted-foreground">
						Cập nhật lần cuối {formatDateTime(updatedAt)}
					</p>
				)}
			</CardContent>
		</Card>
	);
}

/**
 * Thẻ "Lịch sử" của chứng từ: ai làm gì, lúc nào (kèm lý do), mới nhất trước, rồi thời điểm cập
 * nhật cuối. Các mốc được xếp theo thời gian (cùng thời điểm: giữ thứ tự khai báo).
 */
export function AuditTimelineCard({
	events,
	updatedAt,
	children,
}: {
	events: (AuditEvent | null)[];
	updatedAt: string;
	/** Nội dung thêm dưới danh sách mốc (vd ghi chú duyệt) */
	children?: ReactNode;
}) {
	const list = events
		.filter((e) => e !== null)
		.map((e, i) => ({ ...e, i }))
		.sort((a, b) => b.at.localeCompare(a.at) || b.i - a.i);

	return (
		<HistoryCard updatedAt={updatedAt} footer={children}>
			<Timeline>
				{list.map((event) => (
					<TimelineItem
						key={`${event.label}:${event.at}`}
						title={<EventBadge label={event.label} tone={event.tone} />}
						by={event.by}
						at={event.at}
						note={event.note}
						notePrefix="Lý do: "
					/>
				))}
			</Timeline>
		</HistoryCard>
	);
}
