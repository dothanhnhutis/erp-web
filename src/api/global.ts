import {
	type ErrorInterceptor,
	FetchAPI,
	type FetchAPIRequestConfig,
} from "./api";
import AuthApi from "./auth-api";
import { BomApi } from "./bom-api";
import { GoodsReceiptApi } from "./goods-receipt-api";
import { InventoryPeriodApi } from "./inventory-period-api";
import { ItemApi } from "./item-api";
import { LotApi, MarketLotApi, PackageApi, ScanApi } from "./lot-api";
import { NotificationApi } from "./notification-api";
import { ProductionOrderApi } from "./production-order-api";
import { PurchaseOrderApi } from "./purchase-order-api";
import RoleApi from "./role-api";
import { StockAdjustmentApi } from "./stock-adjustment-api";
import { StockApi } from "./stock-api";
import { StockCountApi } from "./stock-count-api";
import { StockIssueApi } from "./stock-issue-api";
import { StockOpeningApi } from "./stock-opening-api";
import { StockTransferApi } from "./stock-transfer-api";
import { UomApi } from "./uom-api";
import UserApi from "./user-api";
import { VendorApi } from "./vendor-api";
import { CostAdjustmentApi, VendorInvoiceApi } from "./vendor-invoice-api";
import { VendorLotApi } from "./vendor-lot-api";
import { WarehouseApi } from "./warehouse-api";

/** Gốc API (vd `http://localhost:4000/api/v1`) — cũng dùng cho SSE */
export const host = import.meta.env.VITE_SERVER_URL || "";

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
	public stockOpening = new StockOpeningApi(createHttp("/stock-openings"));
	public goodsReceipt = new GoodsReceiptApi(createHttp("/goods-receipts"));
	public lot = new LotApi(createHttp("/lots"));
	public vendorLot = new VendorLotApi(createHttp("/vendor-lots"));
	public marketLot = new MarketLotApi(createHttp("/market-lots"));
	public scan = new ScanApi(createHttp("/scan"));
	public packages = new PackageApi(
		createHttp("/packages"),
		createHttp("/labels"),
	);
	public vendorInvoice = new VendorInvoiceApi(
		createHttp("/vendor-invoices"),
		createHttp("/goods-receipts"),
	);
	public costAdjustment = new CostAdjustmentApi(
		createHttp("/cost-adjustments"),
	);
	public stockTransfer = new StockTransferApi(createHttp("/stock-transfers"));
	public stockIssue = new StockIssueApi(createHttp("/stock-issues"));
	public stockAdjustment = new StockAdjustmentApi(
		createHttp("/stock-adjustments"),
	);
	public stockCount = new StockCountApi(createHttp("/stock-counts"));
	public stock = new StockApi(createHttp("/stock"));
	public bom = new BomApi(createHttp("/boms"));
	public notification = new NotificationApi(createHttp("/notifications"));
	public inventoryPeriod = new InventoryPeriodApi(
		createHttp("/inventory-periods"),
	);
	public productionOrder = new ProductionOrderApi(
		createHttp("/production-orders"),
	);
}

const globalServices = new GlobalServices();

export default globalServices;
