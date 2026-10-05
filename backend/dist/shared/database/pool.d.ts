import 'dotenv/config';
import { QueryResult } from 'pg';
export declare const pool: {
    query: <T = any>(text: string, params?: any[]) => Promise<QueryResult<T>>;
    end: () => Promise<void>;
    on: (event: any, listener: (...args: any[]) => void) => void;
};
