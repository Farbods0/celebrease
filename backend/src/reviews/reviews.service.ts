import { PrismaService } from "@/common/services/prisma.service";
import { CreateReviewDto } from "@/reviews/dto/create-review.dto";
import { ListReviewsDto } from "@/reviews/dto/list-reviews.dto";
import { UpdateReviewDto } from "@/reviews/dto/update-review.dto";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Cache } from "cache-manager";

const ACTIVE_REVIEWS_CACHE_KEY = "reviews:active";
const ACTIVE_REVIEWS_TTL_MS = 1000 * 60 * 5;

@Injectable()
export class ReviewsService {
    constructor(
        private readonly prisma: PrismaService,
        @Inject(CACHE_MANAGER) private readonly cache: Cache,
    ) {}

    async list(query: ListReviewsDto) {
        const { page, limit, search } = query;
        const skip = (page - 1) * limit;

        const where = {
            ...(search
                ? {
                      OR: [
                          { name: { contains: search, mode: "insensitive" as const } },
                          { content: { contains: search, mode: "insensitive" as const } },
                      ],
                  }
                : {}),
        };

        const [items, total] = await this.prisma.$transaction([
            this.prisma.review.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
            }),
            this.prisma.review.count({ where }),
        ]);

        return { items, total };
    }

    async create(dto: CreateReviewDto) {
        const created = await this.prisma.review.create({
            data: {
                name: dto.name,
                image: dto.image,
                rating: dto.rating,
                content: dto.content,
                isActive: dto.isActive ?? true,
            },
        });
        await this.cache.del(ACTIVE_REVIEWS_CACHE_KEY);
        return created;
    }

    async update(id: string, dto: UpdateReviewDto) {
        const review = await this.prisma.review.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name }),
                ...(dto.image !== undefined && { image: dto.image }),
                ...(dto.rating !== undefined && { rating: dto.rating }),
                ...(dto.content !== undefined && { content: dto.content }),
                ...(dto.isActive !== undefined && { isActive: dto.isActive }),
            },
        });

        if (!review) throw new NotFoundException("Review not found");

        await this.cache.del(ACTIVE_REVIEWS_CACHE_KEY);
        return review;
    }

    async getActiveReviews() {
        const cached = await this.cache.get<{ items: unknown[] }>(ACTIVE_REVIEWS_CACHE_KEY);
        if (cached) return cached;

        const items = await this.prisma.review.findMany({
            where: { isActive: true },
            orderBy: { createdAt: "desc" },
        });

        const result = { items };
        await this.cache.set(ACTIVE_REVIEWS_CACHE_KEY, result, ACTIVE_REVIEWS_TTL_MS);
        return result;
    }

    async remove(id: string) {
        const review = await this.prisma.review.findUnique({ where: { id }, select: { id: true } });
        if (!review) throw new NotFoundException("Review not found");
        await this.prisma.review.delete({ where: { id } });
        await this.cache.del(ACTIVE_REVIEWS_CACHE_KEY);
        return { id };
    }
}
