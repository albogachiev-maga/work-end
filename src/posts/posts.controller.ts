import {
  BadRequestException,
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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { coverUploadOptions } from '../common/upload/cover-upload';
import { CreatePostDto } from './dto/create-post.dto';
import { PostsQueryDto } from './dto/posts-query.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostsService } from './posts.service';

const coverSchema = { type: 'string', format: 'binary', description: 'Изображение (jpeg/png/webp/gif, до 5 МБ)' };

@ApiTags('Posts')
@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен JWT' })
  @ApiOperation({ summary: 'Создать статью (опционально с обложкой, multipart/form-data)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'content'],
      properties: {
        title: { type: 'string', example: 'Мой первый пост' },
        content: { type: 'string', example: 'Текст статьи...' },
        cover: coverSchema,
      },
    },
  })
  @UseInterceptors(FileInterceptor('cover', coverUploadOptions))
  create(@Body() dto: CreatePostDto, @CurrentUser() user: AuthUser, @UploadedFile() cover?: Express.Multer.File) {
    return this.posts.create(dto, user, cover);
  }

  @Get()
  @ApiOperation({ summary: 'Список статей (публично, с пагинацией и поиском по заголовку)' })
  findAll(@Query() query: PostsQueryDto) {
    return this.posts.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить статью (публично)' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.posts.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Обновить статью (автор или ADMIN)' })
  @ApiForbiddenResponse({ description: 'Не автор и не администратор' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePostDto, @CurrentUser() user: AuthUser) {
    return this.posts.update(id, dto, user);
  }

  @Patch(':id/cover')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Обновить обложку (автор или ADMIN)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['cover'], properties: { cover: coverSchema } } })
  @ApiForbiddenResponse({ description: 'Не автор и не администратор' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  @UseInterceptors(FileInterceptor('cover', coverUploadOptions))
  updateCover(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @UploadedFile() cover?: Express.Multer.File,
  ) {
    if (!cover) throw new BadRequestException('Файл обложки не передан (поле "cover")');
    return this.posts.updateCover(id, user, cover);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Удалить статью (автор или ADMIN)' })
  @ApiForbiddenResponse({ description: 'Не автор и не администратор' })
  @ApiNotFoundResponse({ description: 'Статья не найдена' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.posts.remove(id, user);
  }
}
