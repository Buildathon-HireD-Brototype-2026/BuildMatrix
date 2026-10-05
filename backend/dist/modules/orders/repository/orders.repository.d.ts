import { Order } from '../model/orders.model';
export declare class OrdersRepository {
    findAll(): Promise<Order[]>;
    findById(id: number): Promise<Order | null>;
    findByCompanyId(companyId: number): Promise<Order[]>;
    create(data: Partial<Order>): Promise<Order>;
    updateStatus(id: number, status: string, rejectionReason?: string): Promise<Order | null>;
}
