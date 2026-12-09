import { p } from './db-env';
const models = ['User','Project','BroadcastTask','TaskAssignment','MaterialRequest','MaterialDispatch','MaterialReceipt','PettyCashEntry','MachineLog','DailyWorkbookEntry','SitePhoto','ProgressEntry','AttendanceRecord','StaffAttendance','LedgerEntry','ClientInvoice','PurchaseOrder','GoodsReceipt','VendorInvoice','GatePass','Loan','LoanEmi','SubcontractorBill','ScrapSale','FileTracker','Approval','Notification','VerificationRequest','Milestone','BoqItem','Document','VendorMaster','MaterialMaster','MachineryMaster','BankAccount','VendorProject','Delegation','ProjectMedia','Firm'];
const counts: Record<string, any> = {};
for (const m of models) counts[m] = await (p as any)[m].count();
console.log(JSON.stringify(counts));
const users = await p.user.findMany({ select: { username: true, role: true, isActive: true, name: true } });
console.log('\nUSERS:', JSON.stringify(users, null, 1));
await p.$disconnect();
