import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { formatDateTime, userName } from "#/lib/format";

type Actor = { username: string | null; email: string };

export type AuditEvent = {
	label: string;
	by: Actor;
	at: string;
	/** Lý do (huỷ, trả lại...) */
	note?: string | null;
};

/** Một mốc lịch sử; chưa xảy ra (thiếu người hoặc thời điểm) → `null` (bị bỏ qua) */
export function auditEvent(
	label: string,
	by: Actor | null | undefined,
	at: string | null | undefined,
	note?: string | null,
): AuditEvent | null {
	return by && at ? { label, by, at, note } : null;
}

/**
 * Thẻ "Lịch sử" của chứng từ: ai làm gì, lúc nào (kèm lý do), rồi thời điểm cập nhật cuối.
 * `sorted`: xếp theo thời gian (khi các mốc có thể lặp / đổi thứ tự, vd trả lại rồi gửi lại).
 */
export function AuditTimelineCard({
	events,
	updatedAt,
	sorted,
	children,
}: {
	events: (AuditEvent | null)[];
	updatedAt: string;
	sorted?: boolean;
	/** Nội dung thêm dưới danh sách mốc (vd ghi chú duyệt) */
	children?: ReactNode;
}) {
	const list = events.filter((e) => e !== null);
	if (sorted) list.sort((a, b) => a.at.localeCompare(b.at));

	return (
		<Card>
			<CardHeader>
				<CardTitle>Lịch sử</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<ol className="space-y-3">
					{list.map((event) => (
						<li key={`${event.label}:${event.at}`} className="text-sm">
							<div className="font-medium">{event.label}</div>
							<div className="text-xs text-muted-foreground">
								{userName(event.by)} · {formatDateTime(event.at)}
							</div>
							{event.note && (
								<div className="mt-1 rounded-xl bg-muted/50 px-3 py-2 text-xs">
									Lý do: {event.note}
								</div>
							)}
						</li>
					))}
				</ol>
				{children}
				<p className="text-xs text-muted-foreground">
					Cập nhật lần cuối {formatDateTime(updatedAt)}
				</p>
			</CardContent>
		</Card>
	);
}
