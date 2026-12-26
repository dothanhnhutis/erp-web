import type { ReactNode } from "react";
import type { DocumentAction, DocumentEvent } from "#/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { formatDateTime, userName } from "#/lib/format";
import { cn } from "#/lib/utils";
import { StatusBadge, type StatusTone } from "./status-badge";

type Actor = { username: string | null; email: string };

export type AuditEvent = {
	label: string;
	by: Actor;
	at: string;
	note?: string | null;
	tone?: StatusTone;
};

export function auditEvent(
	label: string,
	by: Actor | null | undefined,
	at: string | null | undefined,
	options: { note?: string | null; tone?: StatusTone } = {},
): AuditEvent | null {
	return by && at ? { label, by, at, ...options } : null;
}

const ACTION_TONES: Partial<Record<DocumentAction, StatusTone>> = {
	SUBMIT: "warning",
	REJECT: "danger",
	APPROVE: "success",
	POST: "success",
	CONFIRM: "success",
	REOPEN: "warning",
	CANCEL: "danger",
};

export function documentEvents(
	events: DocumentEvent[],
	labels: Partial<Record<DocumentAction, string>>,
): AuditEvent[] {
	const totals = new Map<DocumentAction, number>();
	for (const e of events) totals.set(e.action, (totals.get(e.action) ?? 0) + 1);
	const seen = new Map<DocumentAction, number>();
	return events.map((e) => {
		const nth = (seen.get(e.action) ?? 0) + 1;
		seen.set(e.action, nth);
		const label = labels[e.action] ?? e.action;
		return {
			label: (totals.get(e.action) ?? 0) > 1 ? `${label} (lần ${nth})` : label,
			by: e.created_by,
			at: e.created_at,
			note: e.reason,
			tone: ACTION_TONES[e.action],
		};
	});
}

export function lastRejectReason(events: DocumentEvent[]): string | null {
	return events.filter((e) => e.action === "REJECT").at(-1)?.reason ?? null;
}

export function EventBadge({
	label,
	tone = "neutral",
}: {
	label: string;
	tone?: StatusTone;
}) {
	return <StatusBadge status="x" map={{ x: { label, tone } }} />;
}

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

export function HistoryCard({
	title = "Lịch sử",
	children,
	footer,
	updatedAt,
}: {
	title?: string;
	children: ReactNode;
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

export function AuditTimelineCard({
	events,
	updatedAt,
	children,
}: {
	events: (AuditEvent | null)[];
	updatedAt: string;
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
