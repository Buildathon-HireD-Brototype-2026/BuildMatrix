import { OrdersService } from '../service/orders.service';
import { CreateOrderDto, RejectOrderDto } from '../validation/orders.dto';
export declare class OrdersController {
    private readonly ordersService;
    constructor(ordersService: OrdersService);
    getAllOrders(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/orders.model").Order[];
    }>;
    getOrderById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/orders.model").Order;
    }>;
    createOrder(dto: CreateOrderDto): Promise<{
        message: "Order created successfully";
        data: import("../model/orders.model").Order;
    }>;
    rejectOrder(id: number, dto: RejectOrderDto): Promise<{
        message: "Order rejected successfully";
        data: import("../model/orders.model").Order;
    }>;
}
