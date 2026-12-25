import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CommentsService } from './comments.service';
import { CreateCommentDto, UpdateCommentDto } from './dto/comment.dto';

@ApiTags('Comments')
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Post('posts/:postId/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен JWT' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  @ApiOperation({ summary: 'Добавить комментарий к статье' })
  create(
    @Param('postId', ParseIntPipe) postId: number,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.comments.create(postId, dto, user);
  }

  @Get('posts/:postId/comments')
  @ApiOperation({ summary: 'Список комментариев статьи (публично, с пагинацией)' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  findByPost(@Param('postId', ParseIntPipe) postId: number, @Query() query: PaginationQueryDto) {
    return this.comments.findByPost(postId, query);
  }

  @Patch('comments/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Редактировать комментарий (автор или ADMIN)' })
  @ApiForbiddenResponse({ description: 'Не автор и не администратор' })
  @ApiNotFoundResponse({ description: 'Комментарий не найден' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCommentDto, @CurrentUser() user: AuthUser) {
    return this.comments.update(id, dto, user);
  }

  @Delete('comments/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Удалить комментарий (автор или ADMIN)' })
  @ApiForbiddenResponse({ description: 'Не автор и не администратор' })
  @ApiNotFoundResponse({ description: 'Комментарий не найден' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.comments.remove(id, user);
  }
}
