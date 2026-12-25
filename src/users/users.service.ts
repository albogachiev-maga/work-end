import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto, paginated } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';

const publicUser = { id: true, email: true, name: true, role: true, createdAt: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { ...publicUser, _count: { select: { posts: true, comments: true } } },
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    return user;
  }

  async findAll(query: PaginationQueryDto) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: publicUser,
        orderBy: { id: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count(),
    ]);
    return paginated(data, total, query);
  }
}

