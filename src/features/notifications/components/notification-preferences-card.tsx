import { useQuery } from "@tanstack/react-query";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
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
						{prefs.data.map((p) => {
							const saving =
								update.isPending && update.variables?.items[0]?.type === p.type;
							return (
								<li
									key={p.type}
									className="flex items-center justify-between gap-4 py-3"
								>
									<div className="min-w-0 space-y-0.5">
										<Label htmlFor={`pref-${p.type}`} className="font-normal">
											{p.label}
										</Label>
										<p className="text-xs text-muted-foreground">
											Mặc định: {p.email_default ? "bật" : "tắt"}
										</p>
									</div>
									<div className="flex shrink-0 items-center gap-2">
										{saving && <Spinner className="size-4" />}
										<Switch
											id={`pref-${p.type}`}
											checked={p.email_enabled}
											disabled={saving}
											onCheckedChange={(checked) =>
												update.mutate(
													{
														items: [{ type: p.type, email_enabled: checked }],
													},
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
																title: `Không lưu được "${p.label}"`,
																description: getErrorMessage(error),
															}),
													},
												)
											}
										/>
									</div>
								</li>
							);
						})}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
