import {
	type ErrorInterceptor,
	FetchAPI,
	type FetchAPIRequestConfig,
} from "./api";
import AuthApi from "./auth-api";
import { ItemApi } from "./item-api";
import { PurchaseOrderApi } from "./purchase-order-api";
import RoleApi from "./role-api";
import { UomApi } from "./uom-api";
import UserApi from "./user-api";
import { VendorApi } from "./vendor-api";
import { WarehouseApi } from "./warehouse-api";

const host = import.meta.env.VITE_SERVER_URL || "";

// Không đặt Content-Type mặc định: FetchAPI tự đặt `application/json` khi body là object,
// còn FormData (upload) để trình duyệt tự sinh multipart boundary.
const baseConfig: FetchAPIRequestConfig = {
	credentials: "include",
	headers: {
		Accept: "application/json",
	},
};

// ============================================================================
// Tự refresh access token (sống 15 phút) khi gặp 401
// ============================================================================

let refreshing: Promise<unknown> | null = null;
let onSessionExpired: (() => void) | null = null;

/** Đăng ký hành động khi phiên hết hạn hẳn (refresh thất bại). Gọi một lần ở main.tsx. */
export function setSessionExpiredHandler(handler: () => void) {
	onSessionExpired = handler;
}

/** Các request 401 đồng thời dùng chung MỘT lần gọi refresh */
function refreshSession() {
	refreshing ??= globalServices.auth.refreshToken().finally(() => {
		refreshing = null;
	});
	return refreshing;
}

const authRefreshInterceptor: ErrorInterceptor = async (error, retry) => {
	if (error.status !== 401 || error.config.skipAuthRefresh) throw error;
	try {
		await refreshSession();
	} catch {
		onSessionExpired?.();
		throw error;
	}
	return retry();
};

function createHttp(path: string) {
	const http = FetchAPI.create({ ...baseConfig, baseUrl: `${host}${path}` });
	http.interceptors.error.push(authRefreshInterceptor);
	return http;
}

// ============================================================================
// Services
// ============================================================================

class GlobalServices {
	public auth = new AuthApi(createHttp("/auth"));
	public user = new UserApi(createHttp("/users"));
	public role = new RoleApi(createHttp("/roles"), createHttp("/permissions"));
	public warehouse = new WarehouseApi(createHttp("/warehouse"));
	public uom = new UomApi(createHttp("/uoms"));
	public item = new ItemApi(createHttp("/items"));
	public vendor = new VendorApi(createHttp("/vendors"));
	public purchaseOrder = new PurchaseOrderApi(createHttp("/purchase-orders"));
}

const globalServices = new GlobalServices();

export default globalServices;
