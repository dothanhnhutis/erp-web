import { useQuery } from "@tanstack/react-query";
import { LogOutIcon } from "lucide-react";
import React from "react";
import type { Session } from "#/api/user-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { useRevokeOtherSessions, useRevokeSession } from "../hooks";
import { mySessionsQueryOptions } from "../queries";
import { SessionList, sessionTitle } from "./session-list";

/** Phiên đăng nhập của chính mình (`/settings/sessions`) */
export function SessionsCard() {
	const sessions = useQuery(mySessionsQueryOptions);
	const revokeOthers = useRevokeOtherSessions();
	const revoke = useRevokeSession();
	const [confirmOthers, setConfirmOthers] = React.useState(false);
	const [revoking, setRevoking] = React.useState<Session | null>(null);

	const otherCount = sessions.data?.filter((s) => !s.current).length ?? 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiên đăng nhập</CardTitle>
				<CardDescription>
					Các thiết bị đang đăng nhập tài khoản của bạn. Nếu thấy thiết bị lạ,
					hãy đăng xuất thiết bị đó và đổi mật khẩu.
				</CardDescription>
				<CardAction>
					<Button
						variant="outline"
						size="sm"
						disabled={otherCount === 0}
						onClick={() => setConfirmOthers(true)}
					>
						<LogOutIcon />
						Đăng xuất thiết bị khác
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent>
				<SessionList query={sessions} onRevoke={setRevoking} />
			</CardContent>

			<ConfirmDialog
				open={confirmOthers}
				onOpenChange={setConfirmOthers}
				title="Đăng xuất tất cả thiết bị khác?"
				description={`${otherCount} thiết bị sẽ phải đăng nhập lại. Thiết bị này vẫn giữ đăng nhập.`}
				confirmLabel="Đăng xuất"
				destructive
				onConfirm={async () => {
					try {
						const { data } = await revokeOthers.mutateAsync();
						toast.add({
							type: "success",
							title: `Đã đăng xuất ${data.revoked} thiết bị`,
						});
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
			<ConfirmDialog
				open={revoking !== null}
				onOpenChange={(open) => !open && setRevoking(null)}
				title="Đăng xuất thiết bị này?"
				description={
					revoking
						? `${sessionTitle(revoking)} sẽ phải đăng nhập lại.`
						: undefined
				}
				confirmLabel="Đăng xuất"
				destructive
				onConfirm={async () => {
					if (!revoking) return;
					try {
						await revoke.mutateAsync(revoking.id);
						toast.add({ type: "success", title: "Đã đăng xuất thiết bị" });
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</Card>
	);
}
