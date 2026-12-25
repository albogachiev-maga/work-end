import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class PostsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Поиск по заголовку' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
