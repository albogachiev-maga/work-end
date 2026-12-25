import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto, paginated } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto, UpdateCommentDto } from './dto/comment.dto';

const include = { author: { select: { id: true, name: true } } };

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(postId: number, dto: CreateCommentDto, user: AuthUser) {
    await this.assertPostExists(postId);
    return this.prisma.comment.create({
      data: { text: dto.text, postId, authorId: user.id },
      include,
    });
  }

  async findByPost(postId: number, query: PaginationQueryDto) {
    await this.assertPostExists(postId);
    const where = { postId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.comment.findMany({
        where,
        include,
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.comment.count({ where }),
    ]);
    return paginated(data, total, query);
  }

  async update(id: number, dto: UpdateCommentDto, user: AuthUser) {
    await this.getOwnedComment(id, user);
    return this.prisma.comment.update({ where: { id }, data: { text: dto.text }, include });
  }

  async remove(id: number, user: AuthUser) {
    await this.getOwnedComment(id, user);
    await this.prisma.comment.delete({ where: { id } });
  }

  private async assertPostExists(postId: number) {
    const post = await this.prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
    if (!post) throw new NotFoundException('Статья не найдена');
  }

  /** Автор комментария или ADMIN. */
  private async getOwnedComment(id: number, user: AuthUser) {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new NotFoundException('Комментарий не найден');
    if (comment.authorId !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Вы не являетесь автором этого комментария');
    }
    return comment;
  }
}
