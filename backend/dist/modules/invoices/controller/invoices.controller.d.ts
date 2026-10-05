import { InvoicesService } from '../service/invoices.service';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
export declare class InvoicesController {
    private readonly invoicesService;
    constructor(invoicesService: InvoicesService);
    getAllStatements(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/invoices.model").MonthlyStatement[];
    }>;
    getStatementById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/invoices.model").MonthlyStatement;
    }>;
    generateInvoice(dto: GenerateInvoiceDto): Promise<{
        message: "Invoice generated successfully";
        data: import("../model/invoices.model").MonthlyStatement;
    }>;
    verifyInvoice(id: number, req: any, dto: VerifyInvoiceDto): Promise<{
        message: "First admin verification completed" | "Second admin verification completed, invoice approved";
        data: {
            verification: import("../model/invoices.model").StatementVerification;
            statement: import("../model/invoices.model").MonthlyStatement;
        };
    }>;
}
