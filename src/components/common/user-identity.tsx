import type { UserAvatar } from "#/api/user-api";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { cn } from "#/lib/utils";

type Identity = {
	username: string | null;
	email: string;
	avatar?: UserAvatar | null;
};

/** Chữ viết tắt từ tên (hoặc email) để làm ảnh đại diện mặc định */
export function getInitials(user: Pick<Identity, "username" | "email">) {
	const source = user.username?.trim() || user.email;
	const words = source.split(/[\s@._-]+/).filter(Boolean);
	return (
		words
			.slice(-2)
			.map((w) => w[0])
			.join("")
			.toUpperCase() || "?"
	);
}

export function UserAvatarImage({
	user,
	className,
	size = "default",
}: {
	user: Identity;
	className?: string;
	size?: "sm" | "default" | "lg";
}) {
	return (
		<Avatar size={size} className={className}>
			<AvatarImage
				src={user.avatar?.thumbnail_url}
				alt={user.username ?? user.email}
			/>
			<AvatarFallback>{getInitials(user)}</AvatarFallback>
		</Avatar>
	);
}

/** Avatar + tên hiển thị + email */
export function UserIdentity({
	user,
	className,
}: {
	user: Identity;
	className?: string;
}) {
	return (
		<div className={cn("flex min-w-0 items-center gap-3", className)}>
			<UserAvatarImage user={user} />
			<div className="min-w-0">
				<div className="truncate font-medium">
					{user.username || (
						<span className="text-muted-foreground italic">Chưa đặt tên</span>
					)}
				</div>
				<div className="truncate text-xs text-muted-foreground">
					{user.email}
				</div>
			</div>
		</div>
	);
}
