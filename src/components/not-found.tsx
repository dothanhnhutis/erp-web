import { useRouter } from "@tanstack/react-router";
import { ArrowLeftIcon, CompassIcon } from "lucide-react";
import { Button } from "#/components/ui/button";

/** Trang không tồn tại (hoặc chức năng chưa được xây dựng) */
export function NotFound() {
	const router = useRouter();
	return (
		<div className="flex min-h-[60svh] flex-col items-center justify-center gap-4 p-6 text-center">
			<CompassIcon className="size-12 text-muted-foreground" />
			<div className="space-y-1">
				<h1 className="text-xl font-bold">Không tìm thấy trang</h1>
				<p className="text-sm text-muted-foreground">
					Trang không tồn tại hoặc chức năng đang được xây dựng.
				</p>
			</div>
			<Button variant="outline" onClick={() => router.history.back()}>
				<ArrowLeftIcon />
				Quay lại
			</Button>
		</div>
	);
}
