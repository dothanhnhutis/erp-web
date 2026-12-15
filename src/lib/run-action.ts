import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";

export async function runAction(
	action: () => Promise<unknown>,
	success?: string,
) {
	try {
		await action();
		if (success) toast.add({ type: "success", title: success });
	} catch (error) {
		toast.add({ type: "error", title: getErrorMessage(error) });
		throw error;
	}
}
