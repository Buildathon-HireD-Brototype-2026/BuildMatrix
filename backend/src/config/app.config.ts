export interface AppConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  apiPrefix: string;
  cors: {
    origin: string[] | string | boolean;
    credentials: boolean;
  };
  swagger: {
    title: string;
    description: string;
    version: string;
    path: string;
  };
}

export const appConfig = (): AppConfig => {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = parseInt(process.env.PORT || '5000', 10);
  const configuredCorsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : [
        'http://localhost:5173',
        'http://localhost:5174',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
        'http://localhost:8081',
      ];

  return {
    port,
    nodeEnv,
    isProduction: nodeEnv === 'production',
    isDevelopment: nodeEnv === 'development',
    isTest: nodeEnv === 'test',
    apiPrefix: 'api/v1',
    cors: {
      origin: nodeEnv === 'production' ? configuredCorsOrigins : true,
      credentials: true,
    },
    swagger: {
      title: 'HireD TMS API Documentation',
      description: 'HireD Transportation Management System - NestJS Modular Monolith API',
      version: '1.0',
      path: 'api/docs',
    },
  };
};
