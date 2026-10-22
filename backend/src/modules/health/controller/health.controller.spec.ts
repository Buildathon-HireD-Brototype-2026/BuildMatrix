import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from '../service/health.service';
import { HealthRepository } from '../repository/health.repository';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService, HealthRepository],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return health status with success and message', () => {
    const result = controller.getHealth();
    expect(result).toHaveProperty('success', true);
    expect(result).toHaveProperty('message', 'HireD API is running');
    expect(result.data).toHaveProperty('status', 'ok');
    expect(typeof result.data.uptime).toBe('number');
    expect(typeof result.data.timestamp).toBe('string');
  });
});
