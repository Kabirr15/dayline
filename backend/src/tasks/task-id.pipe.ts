import { BadRequestException, Injectable, ParseIntPipe } from '@nestjs/common';
import type { ArgumentMetadata } from '@nestjs/common';

@Injectable()
export class TaskIdPipe extends ParseIntPipe {
  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    const id = await super.transform(value, metadata);
    if (id < 1 || id > 2147483647) {
      throw new BadRequestException(
        'Task ID must be a positive 32-bit integer',
      );
    }
    return id;
  }
}
