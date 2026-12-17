import { Button } from "#/components/ui/button";
import { getErrorMessage } from "#/lib/form-errors";

export function LoadError({
	error,
	fallback = "Không tải được dữ liệu",
	onRetry,
}: {
	error: unknown;
	fallback?: string;
	onRetry?: () => void;
}) {
	return (
		<div
			role="alert"
			className="flex flex-wrap items-center gap-3 text-sm text-destructive"
		>
			<span>{getErrorMessage(error, fallback)}</span>
			{onRetry && (
				<Button type="button" variant="outline" size="sm" onClick={onRetry}>
					Thử lại
				</Button>
			)}
		</div>
	);
}
