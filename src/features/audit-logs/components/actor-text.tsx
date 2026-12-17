import type { AuditLog } from "#/api/audit-log-api";
import { userName } from "#/lib/format";

export function ActorText({ entry }: { entry: AuditLog }) {
	if (entry.is_system)
		return <span className="text-muted-foreground">Hệ thống</span>;
	if (!entry.changed_by)
		return <span className="text-muted-foreground">Tài khoản đã xoá</span>;
	return userName(entry.changed_by);
}
