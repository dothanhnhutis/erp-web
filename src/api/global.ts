import { FetchAPI, type FetchAPIRequestConfig } from "./api";
import { AuditLogApi } from "./audit-log-api";
import AuthApi from "./auth-api";
import { BomApi } from "./bom-api";
import { CaseApi } from "./case-api";
import { CompanyApi } from "./company-api";
import { CustomerApi } from "./customer-api";
import { CustomerInvoiceApi } from "./customer-invoice-api";
import { CustomerReceiptApi } from "./customer-receipt-api";
import { CustomerReturnApi } from "./customer-return-api";
import { DeliveryApi } from "./delivery-api";
import { EquipmentApi } from "./equipment-api";
import { GoodsReceiptApi } from "./goods-receipt-api";
import { InventoryPeriodApi } from "./inventory-period-api";
import { ItemApi } from "./item-api";
import { ItemPriceApi } from "./item-price-api";
import { LotApi, MarketLotApi, PackageApi, ScanApi } from "./lot-api";
import { MaterialReceiptReportApi } from "./material-receipt-report-api";
import { NotificationApi } from "./notification-api";
import { OperationModeApi } from "./operation-mode-api";
import { PayableApi } from "./payable-api";
import { ProductionOrderApi } from "./production-order-api";
import { ProductionPlanApi } from "./production-plan-api";
import { PurchaseOrderApi } from "./purchase-order-api";
import {
	BatchRecordApi,
	ItemSpecApi,
	QualityFileApi,
	TestReportApi,
} from "./quality-api";
import { ReceivableApi } from "./receivable-api";
import RoleApi from "./role-api";
import { SalesOrderApi } from "./sales-order-api";
import { createAuthRefreshInterceptor } from "./session-refresh";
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
import { VendorPaymentApi } from "./vendor-payment-api";
import { WarehouseApi } from "./warehouse-api";

export const host = import.meta.env.VITE_SERVER_URL || "";

const baseConfig: FetchAPIRequestConfig = {
	credentials: "include",
	headers: {
		Accept: "application/json",
	},
};

let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: () => void) {
	onSessionExpired = handler;
}

const authRefreshInterceptor = createAuthRefreshInterceptor({
	refresh: () => globalServices.auth.refreshToken(),
	onExpired: () => onSessionExpired?.(),
});

function createHttp(path: string) {
	const http = FetchAPI.create({ ...baseConfig, baseUrl: `${host}${path}` });
	http.interceptors.error.push(authRefreshInterceptor);
	return http;
}

class GlobalServices {
	public auth = new AuthApi(createHttp("/auth"));
	public user = new UserApi(createHttp("/users"));
	public role = new RoleApi(createHttp("/roles"), createHttp("/permissions"));
	public auditLog = new AuditLogApi(createHttp("/audit-logs"));
	public warehouse = new WarehouseApi(createHttp("/warehouse"));
	public uom = new UomApi(createHttp("/uoms"));
	public item = new ItemApi(createHttp("/items"));
	public vendor = new VendorApi(createHttp("/vendors"));
	public purchaseOrder = new PurchaseOrderApi(createHttp("/purchase-orders"));
	public customer = new CustomerApi(createHttp("/customers"));
	public salesOrder = new SalesOrderApi(createHttp("/sales-orders"));
	public customerReturn = new CustomerReturnApi(
		createHttp("/customer-returns"),
	);
	public customerInvoice = new CustomerInvoiceApi(
		createHttp("/customer-invoices"),
	);
	public customerReceipt = new CustomerReceiptApi(
		createHttp("/customer-receipts"),
	);
	public receivable = new ReceivableApi(createHttp("/receivables"));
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
	public vendorPayment = new VendorPaymentApi(
		createHttp("/vendor-payments"),
		createHttp("/vendor-invoices"),
	);
	public payable = new PayableApi(createHttp("/payables"));
	public itemPrice = new ItemPriceApi(createHttp("/item-prices"));
	public delivery = new DeliveryApi(`${host}/deliveries`);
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
	public materialReceiptReport = new MaterialReceiptReportApi(
		createHttp("/reports/material-receipts"),
	);
	public inventoryPeriod = new InventoryPeriodApi(
		createHttp("/inventory-periods"),
	);
	public operationMode = new OperationModeApi(createHttp("/operation-mode"));
	public company = new CompanyApi(createHttp("/company"));
	public itemSpec = new ItemSpecApi(createHttp("/item-specs"));
	public testReport = new TestReportApi(createHttp("/test-reports"));
	public batchRecord = new BatchRecordApi(createHttp("/batch-records"));
	public deviation = new CaseApi(createHttp("/deviations"));
	public complaint = new CaseApi(createHttp("/complaints"));
	public controlledDocument = new CaseApi(createHttp("/documents"));
	public training = new CaseApi(createHttp("/trainings"));
	public internalAudit = new CaseApi(createHttp("/internal-audits"));
	public equipment = new EquipmentApi(createHttp("/equipment"));
	public qualityFile = new QualityFileApi(createHttp("/quality-files"));
	public productionOrder = new ProductionOrderApi(
		createHttp("/production-orders"),
	);
	public productionPlan = new ProductionPlanApi(
		createHttp("/production-plans"),
	);
}

const globalServices = new GlobalServices();

export default globalServices;
