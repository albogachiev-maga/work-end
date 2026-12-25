import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { paginated } from '../common/dto/pagination-query.dto';
import { coverUrl, removeCoverFile } from '../common/upload/cover-upload';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { PostsQueryDto } from './dto/posts-query.dto';
import { UpdatePostDto } from './dto/update-post.dto';

const postInclude = {
  author: { select: { id: true, name: true } },
  _count: { select: { comments: true } },
} satisfies Prisma.PostInclude;

type PostWithRelations = Prisma.PostGetPayload<{ include: typeof postInclude }>;

function toDto({ coverPath, ...post }: PostWithRelations) {
  return { ...post, coverUrl: coverUrl(coverPath) };
}

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePostDto, user: AuthUser, cover?: Express.Multer.File) {
    const post = await this.prisma.post.create({
      data: { ...dto, coverPath: cover?.filename ?? null, authorId: user.id },
      include: postInclude,
    });
    return toDto(post);
  }

  async findAll(query: PostsQueryDto) {
    const where: Prisma.PostWhereInput = query.search
      ? { title: { contains: query.search, mode: 'insensitive' } }
      : {};
    const [posts, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        include: postInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.post.count({ where }),
    ]);
    return paginated(posts.map(toDto), total, query);
  }

  async findOne(id: number) {
    const post = await this.prisma.post.findUnique({ where: { id }, include: postInclude });
    if (!post) throw new NotFoundException('Статья не найдена');
    return toDto(post);
  }

  async update(id: number, dto: UpdatePostDto, user: AuthUser) {
    await this.getOwnedPost(id, user);
    const post = await this.prisma.post.update({ where: { id }, data: dto, include: postInclude });
    return toDto(post);
  }

  async updateCover(id: number, user: AuthUser, cover: Express.Multer.File) {
    const existing = await this.getOwnedPost(id, user);
    const post = await this.prisma.post.update({
      where: { id },
      data: { coverPath: cover.filename },
      include: postInclude,
    });
    await removeCoverFile(existing.coverPath);
    return toDto(post);
  }

  async remove(id: number, user: AuthUser) {
    const existing = await this.getOwnedPost(id, user);
    await this.prisma.post.delete({ where: { id } });
    await removeCoverFile(existing.coverPath);
  }

  /** Находит статью и проверяет, что пользователь — автор или ADMIN. */
  private async getOwnedPost(id: number, user: AuthUser) {
    const post = await this.prisma.post.findUnique({ where: { id } });
    if (!post) throw new NotFoundException('Статья не найдена');
    if (post.authorId !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Вы не являетесь автором этой статьи');
    }
    return post;
  }
}
