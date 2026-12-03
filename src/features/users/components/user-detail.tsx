import { useForm } from "@tanstack/react-form";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	BanIcon,
	CheckCircle2Icon,
	InfoIcon,
	LogOutIcon,
	MailIcon,
	Trash2Icon,
} from "lucide-react";
import React from "react";
import * as z from "zod";
import { getRetryAfterSeconds } from "#/api/api";
import type { Session, UpdateUserInput, UserDetail } from "#/api/user-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { UserAvatarImage } from "#/components/common/user-identity";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import {
	SessionList,
	sessionTitle,
} from "#/features/account/components/session-list";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { usernameSchema } from "#/features/auth/schemas";
import { RoleCheckboxList } from "#/features/roles/components/role-checkbox-list";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatDateTime } from "#/lib/format";
import { userStatusMap } from "../constants";
import {
	useDeleteUser,
	useResendActivation,
	useRevokeAllUserSessions,
	useRevokeUserSession,
	useSetUserStatus,
	useUpdateUser,
} from "../hooks";
import { userDetailQueryOptions, userSessionsQueryOptions } from "../queries";

export function UserDetailView({ userId }: { userId: string }) {
	const { data: user } = useSuspenseQuery(userDetailQueryOptions(userId));
	const { data: me } = useQuery(authQueryOptions);
	// BE chặn admin thao tác lên chính mình (đổi vai trò, trạng thái, xoá, phiên)
	const isSelf = me?.id === user.id;
	const canViewSessions = usePermission("USER_SESSION_REVOKE");

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/users", label: "Người dùng" }}
				title={
					<span className="flex items-center gap-3">
						<UserAvatarImage user={user} size="lg" />
						<span className="min-w-0">
							<span className="block truncate">
								{user.username || user.email}
							</span>
							{user.username && (
								<span className="block truncate text-sm font-normal text-muted-foreground">
									{user.email}
								</span>
							)}
						</span>
						<StatusBadge status={user.status} map={userStatusMap} />
					</span>
				}
				actions={<UserActions user={user} isSelf={isSelf} />}
			/>

			{isSelf && (
				<div className="flex items-start gap-3 rounded-2xl border bg-muted/40 p-4 text-sm">
					<InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
					<p>
						Đây là tài khoản của bạn: không tự đổi vai trò, trạng thái hay xoá
						được. Sửa hồ sơ, mật khẩu và phiên đăng nhập tại{" "}
						<Link to="/settings" className="font-medium underline">
							Cài đặt tài khoản
						</Link>
						.
					</p>
				</div>
			)}

			{/* key: nạp lại form khi dữ liệu trên server đổi */}
			<UserInfoCard key={user.updated_at} user={user} isSelf={isSelf} />

			{canViewSessions && !isSelf && user.status === "ACTIVE" && (
				<UserSessionsCard userId={user.id} />
			)}

			<Card>
				<CardContent className="grid gap-4 text-sm sm:grid-cols-3">
					<Meta label="Ngày tạo" value={formatDateTime(user.created_at)} />
					<Meta
						label="Cập nhật lần cuối"
						value={formatDateTime(user.updated_at)}
					/>
					{user.deactivated_at && (
						<Meta
							label="Vô hiệu hoá lúc"
							value={formatDateTime(user.deactivated_at)}
						/>
					)}
				</CardContent>
			</Card>
		</div>
	);
}

function Meta({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<div className="text-muted-foreground">{label}</div>
			<div className="font-medium">{value}</div>
		</div>
	);
}

// ----------------------------------------------------------------------------
// Hành động: gửi lại email kích hoạt, bật/tắt, xoá
// ----------------------------------------------------------------------------

function UserActions({ user, isSelf }: { user: UserDetail; isSelf: boolean }) {
	const navigate = useNavigate();
	const canResend = usePermission("USER_CREATE");
	const canToggle = usePermission("USER_DEACTIVATE");
	const canDelete = usePermission("USER_DELETE");

	const resend = useResendActivation();
	const setStatus = useSetUserStatus(user.id);
	const remove = useDeleteUser();
	const [dialog, setDialog] = React.useState<
		"deactivate" | "activate" | "delete" | null
	>(null);

	const isPending = user.status === "PENDING_PASSWORD";
	const isActive = user.status === "ACTIVE";

	const onResend = async () => {
		try {
			await resend.mutateAsync(user.id);
			toast.add({
				type: "success",
				title: "Đã gửi lại email kích hoạt",
				description: `Gửi tới ${user.email}.`,
			});
		} catch (error) {
			const retryAfter = getRetryAfterSeconds(error);
			toast.add({
				type: "error",
				title: retryAfter
					? `Vừa gửi email, vui lòng chờ ${retryAfter} giây rồi thử lại`
					: getErrorMessage(error),
			});
		}
	};

	const run = async (action: () => Promise<unknown>, success: string) => {
		try {
			await action();
			toast.add({ type: "success", title: success });
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
			throw error;
		}
	};

	if (isSelf) return null;

	return (
		<>
			{isPending && canResend && (
				<Button
					variant="outline"
					disabled={resend.isPending}
					onClick={onResend}
				>
					{resend.isPending ? <Spinner /> : <MailIcon />}
					Gửi lại email kích hoạt
				</Button>
			)}
			{/* User chờ kích hoạt không đổi trạng thái được (BE trả 409) */}
			{!isPending && canToggle && (
				<Button
					variant="outline"
					onClick={() => setDialog(isActive ? "deactivate" : "activate")}
				>
					{isActive ? <BanIcon /> : <CheckCircle2Icon />}
					{isActive ? "Vô hiệu hoá" : "Kích hoạt lại"}
				</Button>
			)}
			{canDelete && (
				<Button variant="destructive" onClick={() => setDialog("delete")}>
					<Trash2Icon />
					Xoá
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "deactivate"}
				onOpenChange={(open) => !open && setDialog(null)}
				title="Vô hiệu hoá người dùng?"
				description={`${user.email} sẽ bị đăng xuất khỏi mọi thiết bị và không đăng nhập được cho tới khi được kích hoạt lại.`}
				confirmLabel="Vô hiệu hoá"
				destructive
				onConfirm={() =>
					run(
						() => setStatus.mutateAsync("DEACTIVATED"),
						"Đã vô hiệu hoá người dùng",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "activate"}
				onOpenChange={(open) => !open && setDialog(null)}
				title="Kích hoạt lại người dùng?"
				description={`${user.email} sẽ đăng nhập được trở lại với mật khẩu cũ.`}
				confirmLabel="Kích hoạt lại"
				onConfirm={() =>
					run(
						() => setStatus.mutateAsync("ACTIVE"),
						"Đã kích hoạt lại người dùng",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "delete"}
				onOpenChange={(open) => !open && setDialog(null)}
				title="Xoá người dùng?"
				description={`${user.email} sẽ bị xoá khỏi danh sách và đăng xuất khỏi mọi thiết bị. Dữ liệu chứng từ họ đã tạo vẫn được giữ.`}
				confirmLabel="Xoá người dùng"
				destructive
				onConfirm={() =>
					run(async () => {
						await remove.mutateAsync(user.id);
						await navigate({ to: "/users", replace: true });
					}, "Đã xoá người dùng")
				}
			/>
		</>
	);
}

// ----------------------------------------------------------------------------
// Tên hiển thị + vai trò
// ----------------------------------------------------------------------------

const userInfoSchema = z.object({
	username: usernameSchema,
	role_ids: z.array(z.string()),
});

function sameSet(a: string[], b: string[]) {
	return a.length === b.length && a.every((id) => b.includes(id));
}

function UserInfoCard({ user, isSelf }: { user: UserDetail; isSelf: boolean }) {
	const canUpdate = usePermission("USER_UPDATE");
	const canViewRoles = usePermission("ROLE_VIEW");
	const update = useUpdateUser(user.id);
	const initialRoleIds = user.roles.map((r) => r.id);

	const form = useForm({
		defaultValues: {
			username: user.username ?? "",
			role_ids: initialRoleIds,
		},
		validators: { onSubmit: userInfoSchema },
		onSubmit: async ({ value }) => {
			// Chỉ gửi trường đã đổi (BE bắt buộc có ít nhất một trường)
			const input: UpdateUserInput = {};
			const username = value.username.trim();
			if (username !== (user.username ?? "")) input.username = username;
			if (!isSelf && !sameSet(value.role_ids, initialRoleIds))
				input.role_ids = value.role_ids;
			if (Object.keys(input).length === 0) return;

			try {
				await update.mutateAsync(input);
				toast.add({ type: "success", title: "Đã cập nhật người dùng" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const readOnly = !canUpdate;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin & vai trò</CardTitle>
				<CardDescription>
					Quyền của người dùng là tổng hợp quyền của mọi vai trò được gán.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<FieldGroup>
						<form.Field name="username">
							{(field) => (
								<TextFormField
									field={field}
									label="Tên hiển thị"
									maxLength={100}
									disabled={readOnly}
								/>
							)}
						</form.Field>

						<form.Field name="role_ids">
							{(field) => (
								<Field>
									<FieldLabel>Vai trò</FieldLabel>
									{canViewRoles ? (
										<RoleCheckboxList
											value={field.state.value}
											onChange={field.handleChange}
											assigned={user.roles}
											disabled={readOnly || isSelf}
										/>
									) : (
										<p className="text-sm">
											{user.roles.map((r) => r.name).join(", ") || "—"}
										</p>
									)}
									{isSelf && (
										<FieldDescription>
											Không thể tự đổi vai trò của chính mình.
										</FieldDescription>
									)}
								</Field>
							)}
						</form.Field>

						{!readOnly && (
							<form.Subscribe
								selector={(state) =>
									[state.isDirty, state.isSubmitting] as const
								}
							>
								{([isDirty, isSubmitting]) => (
									<div className="flex justify-end gap-2">
										<Button
											type="button"
											variant="ghost"
											disabled={!isDirty || isSubmitting}
											onClick={() => form.reset()}
										>
											Hoàn tác
										</Button>
										<Button type="submit" disabled={!isDirty || isSubmitting}>
											{isSubmitting && <Spinner />}
											Lưu thay đổi
										</Button>
									</div>
								)}
							</form.Subscribe>
						)}
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}

// ----------------------------------------------------------------------------
// Phiên đăng nhập của người dùng
// ----------------------------------------------------------------------------

function UserSessionsCard({ userId }: { userId: string }) {
	const sessions = useQuery(userSessionsQueryOptions(userId));
	const revoke = useRevokeUserSession(userId);
	const revokeAll = useRevokeAllUserSessions(userId);
	const [revoking, setRevoking] = React.useState<Session | null>(null);
	const [confirmAll, setConfirmAll] = React.useState(false);
	const count = sessions.data?.length ?? 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiên đăng nhập</CardTitle>
				<CardDescription>
					Thiết bị người dùng này đang đăng nhập.
				</CardDescription>
				<CardAction>
					<Button
						variant="outline"
						size="sm"
						disabled={count === 0}
						onClick={() => setConfirmAll(true)}
					>
						<LogOutIcon />
						Đăng xuất tất cả
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent>
				<SessionList
					query={sessions}
					onRevoke={setRevoking}
					emptyMessage="Người dùng không đăng nhập trên thiết bị nào."
				/>
			</CardContent>

			<ConfirmDialog
				open={confirmAll}
				onOpenChange={setConfirmAll}
				title="Đăng xuất người dùng khỏi mọi thiết bị?"
				description={`${count} thiết bị sẽ phải đăng nhập lại.`}
				confirmLabel="Đăng xuất tất cả"
				destructive
				onConfirm={async () => {
					try {
						const { data } = await revokeAll.mutateAsync();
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
				description={revoking ? sessionTitle(revoking) : undefined}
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
