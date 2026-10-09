import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { StorageService } from './storage.service';
import { R2StorageService } from './r2-storage.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [StorageService, R2StorageService],
  exports: [StorageService, R2StorageService],
})
export class StorageModule {}
