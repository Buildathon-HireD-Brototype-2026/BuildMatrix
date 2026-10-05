import { OrdersRepository } from '../repository/orders.repository';
import { Order } from '../model/orders.model';
import { CreateOrderDto, RejectOrderDto } from '../validation/orders.dto';
export declare class OrdersService {
    private readonly ordersRepository;
    constructor(ordersRepository: OrdersRepository);
    getAllOrders(): Promise<Order[]>;
    getOrderById(id: number): Promise<Order>;
    getCompanyOrders(companyId: number): Promise<Order[]>;
    createOrder(dto: CreateOrderDto): Promise<Order>;
    rejectOrder(id: number, dto: RejectOrderDto): Promise<Order>;
}
