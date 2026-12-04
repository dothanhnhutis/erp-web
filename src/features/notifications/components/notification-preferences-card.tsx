import { useQuery } from "@tanstack/react-query";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { useUpdatePreferences } from "../hooks";
import { preferencesQueryOptions } from "../queries";

/**
 * Bật / tắt email theo từng loại thông báo (`/settings/notification`). Thông báo trong app luôn
 * bật; danh sách chỉ gồm các loại user nhận được theo quyền. Đổi là lưu ngay.
 */
export function NotificationPreferencesCard() {
	const prefs = useQuery(preferencesQueryOptions);
	const update = useUpdatePreferences();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông báo qua email</CardTitle>
				<CardDescription>
					Thông báo trong ứng dụng (chuông trên đầu trang) luôn bật. Chọn thêm
					loại nào cần gửi cả email. Danh sách chỉ gồm các loại bạn nhận được
					theo quyền hiện có.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{prefs.isPending ? (
					<div className="space-y-3">
						{[0, 1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-6 w-full" />
						))}
					</div>
				) : prefs.error ? (
					<p className="text-sm text-destructive">
						{getErrorMessage(prefs.error, "Không tải được cài đặt")}
					</p>
				) : prefs.data.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Bạn chưa nhận loại thông báo nào.
					</p>
				) : (
					<ul className="divide-y">
						{prefs.data.map((p) => (
							<li
								key={p.type}
								className="flex items-center justify-between gap-4 py-3"
							>
								<Label
									htmlFor={`pref-${p.type}`}
									className="flex flex-wrap items-center gap-2 font-normal"
								>
									{p.label}
									{p.email_enabled !== p.email_default && (
										<Badge variant="outline" className="text-xs">
											Mặc định: {p.email_default ? "bật" : "tắt"}
										</Badge>
									)}
								</Label>
								<Checkbox
									id={`pref-${p.type}`}
									checked={p.email_enabled}
									disabled={update.isPending}
									onCheckedChange={(checked) =>
										update.mutate(
											{ items: [{ type: p.type, email_enabled: checked }] },
											{
												onSuccess: () =>
													toast.add({
														type: "success",
														title: checked
															? `Đã bật email: ${p.label}`
															: `Đã tắt email: ${p.label}`,
													}),
												onError: (error) =>
													toast.add({
														type: "error",
														title: getErrorMessage(error),
													}),
											},
										)
									}
								/>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
