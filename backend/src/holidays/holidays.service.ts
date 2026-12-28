import { PrismaService } from "@/common/services/prisma.service";
import { CreateHolidayDto } from "@/holidays/dto/create-holiday.dto";
import { AddHolidayAddOnDto } from "@/holidays/dto/holiday-addon.dto";
import { UpdateHolidayDto } from "@/holidays/dto/update-holiday.dto";
import { UploadService } from "@/upload/upload.service";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Cache } from "cache-manager";

const holidayKitInclude = {
    kits: {
        where: { sellerId: null },
        select: {
            id: true,
            sku: true,
            tier: true,
            price30Day: true,
            price60Day: true,
            deposit: true,
            images: true,
        },
    },
};

const holidayAddOnInclude = {
    addOns: {
        select: {
            addOn: {
                select: {
                    id: true,
                    sku: true,
                    name: true,
                    image: true,
                    description: true,
                    price: true,
                    deposit: true,
                    isActive: true,
                    inventory: {
                        select: {
                            totalQty: true,
                            availableQty: true,
                        },
                    },
                },
            },
        },
    },
};

const holidayKitSelect = {
    id: true,
    sku: true,
    tier: true,
    price30Day: true,
    price60Day: true,
    deposit: true,
    images: true,
    items: {
        select: {
            qty: true,
            item: {
                select: {
                    id: true,
                    sku: true,
                    name: true,
                    image: true,
                    category: true,
                },
            },
        },
    },
    previewItems: {
        orderBy: { sortOrder: "asc" as const },
        select: {
            sortOrder: true,
            item: {
                select: {
                    id: true,
                    sku: true,
                    name: true,
                    image: true,
                },
            },
        },
    },
};

const holidayAddOnSelect = {
    addOn: {
        select: {
            id: true,
            sku: true,
            name: true,
            image: true,
            description: true,
            price: true,
            deposit: true,
        },
    },
};

const HOLIDAYS_LIST_CACHE_KEY = "holidays:list:all";
const HOLIDAYS_LIST_ADDON_CACHE_KEY = "holidays:list:addon";
const HOLIDAY_CACHE_TTL_MS = 60_000;

@Injectable()
export class HolidaysService {
    private readonly trackedCacheKeys = new Set<string>([
        HOLIDAYS_LIST_CACHE_KEY,
        HOLIDAYS_LIST_ADDON_CACHE_KEY,
    ]);

    constructor(
        private readonly prisma: PrismaService,
        private readonly uploadService: UploadService,
        @Inject(CACHE_MANAGER) private readonly cache: Cache,
    ) {}

    private async setCached<T>(key: string, value: T, ttl = HOLIDAY_CACHE_TTL_MS): Promise<void> {
        this.trackedCacheKeys.add(key);
        await this.cache.set(key, value, ttl);
    }

    public async clearCache() {
        const keys = Array.from(this.trackedCacheKeys);
        this.trackedCacheKeys.clear();
        this.trackedCacheKeys.add(HOLIDAYS_LIST_CACHE_KEY);
        this.trackedCacheKeys.add(HOLIDAYS_LIST_ADDON_CACHE_KEY);
        await Promise.all(keys.map((key) => this.cache.del(key)));
    }

    async list(query: Record<string, string | undefined>) {
        const addon = query?.addon === "true";
        const cacheKey = addon ? HOLIDAYS_LIST_ADDON_CACHE_KEY : HOLIDAYS_LIST_CACHE_KEY;

        const cached = await this.cache.get<{ items: unknown[] }>(cacheKey);
        if (cached) {
            return cached;
        }

        const items = await this.prisma.holiday.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            include: {
                ...holidayKitInclude,
                ...(addon ? holidayAddOnInclude : {}),
            },
        });

        const result = { items };
        await this.setCached(cacheKey, result, HOLIDAY_CACHE_TTL_MS);
        return result;
    }

    async listAll() {
        const items = await this.prisma.holiday.findMany({
            orderBy: { sortOrder: "asc" },
            include: holidayKitInclude,
        });
        return { items };
    }

    async listByLoves() {
        const items = await this.prisma.holiday.findMany({
            where: { isActive: true },
            orderBy: {
                loves: { _count: "desc" },
            },
            include: holidayKitInclude,
        });
        return { items };
    }

    async getById(id: string) {
        const cacheKey = `holidays:detail:${id}`;
        const cached = await this.cache.get<Record<string, unknown>>(cacheKey);
        if (cached) return cached;

        const holiday = await this.prisma.holiday.findUnique({
            where: { id },
        });
        if (!holiday) throw new NotFoundException("Holiday not found");

        const [kits, addOns, holidays] = await Promise.all([
            this.prisma.kit.findMany({
                where: { holidayId: holiday.id, sellerId: null },
                select: holidayKitSelect,
            }),
            this.prisma.addOnHoliday.findMany({
                where: { holidayId: holiday.id },
                select: holidayAddOnSelect,
            }),
            this.prisma.holiday.findMany({
                where: {
                    isActive: true,
                    id: { not: id },
                    OR: [{ sortOrder: { gt: holiday.sortOrder } }, { sortOrder: holiday.sortOrder, createdAt: { gt: holiday.createdAt } }],
                },
                orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
                take: 4,
                include: holidayKitInclude,
            }),
        ]);

        const result = { holiday, kits, addOns, holidays };
        await this.setCached(cacheKey, result, HOLIDAY_CACHE_TTL_MS);
        return result;
    }

    async create(dto: CreateHolidayDto) {
        const exists = await this.prisma.holiday.findFirst({ where: { name: dto.name }, select: { id: true } });
        if (exists) throw new ConflictException(`A holiday with name ${dto.name.toLowerCase()} already exists`);

        const created = await this.prisma.holiday.create({
            data: dto,
        });
        await this.clearCache();
        return created;
    }

    async update(id: string, dto: UpdateHolidayDto) {
        const holiday = await this.prisma.holiday.findUnique({ where: { id }, select: { id: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        if (dto.name) {
            const exists = await this.prisma.holiday.findFirst({ where: { name: dto.name }, select: { id: true } });
            if (exists && exists.id !== id) {
                throw new ConflictException(`A holiday with name ${dto.name.toLowerCase()} already exists`);
            }
        }

        const updated = await this.prisma.holiday.update({
            where: { id },
            data: dto,
        });
        await this.clearCache();
        return updated;
    }

    async remove(id: string) {
        const holiday = await this.prisma.holiday.findUnique({ where: { id }, select: { id: true, image: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        const deleted = await this.prisma.holiday.delete({ where: { id } });
        await this.clearCache();
        if (holiday.image) {
            await this.uploadService.deleteImage(holiday.image);
        }
        return deleted;
    }

    async addAddOn(holidayId: string, dto: AddHolidayAddOnDto) {
        const holiday = await this.prisma.holiday.findUnique({ where: { id: holidayId }, select: { id: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        const addOn = await this.prisma.addOn.findUnique({ where: { id: dto.addOnId }, select: { id: true } });
        if (!addOn) throw new NotFoundException("Add-on not found");

        const exists = await this.prisma.addOnHoliday.findUnique({
            where: { addOnId_holidayId: { addOnId: dto.addOnId, holidayId } },
            select: { addOnId: true },
        });
        if (exists) throw new ConflictException("This add-on is already linked to the holiday");

        const created = await this.prisma.addOnHoliday.create({
            data: { addOnId: dto.addOnId, holidayId },
        });
        await this.clearCache();
        return created;
    }

    async removeAddOn(holidayId: string, addOnId: string) {
        const link = await this.prisma.addOnHoliday.findUnique({
            where: { addOnId_holidayId: { addOnId, holidayId } },
            select: { addOnId: true },
        });
        if (!link) throw new NotFoundException("Add-on link not found");

        const deleted = await this.prisma.addOnHoliday.delete({
            where: { addOnId_holidayId: { addOnId, holidayId } },
        });
        await this.clearCache();
        return deleted;
    }

    async listMyLoves(userId: string) {
        const loves = await this.prisma.holidayLove.findMany({
            where: { userId },
            select: { holidayId: true },
        });
        return { holidayIds: loves.map((l) => l.holidayId) };
    }

    async listMyWishlist(userId: string) {
        const items = await this.prisma.holiday.findMany({
            where: { isActive: true, loves: { some: { userId } } },
            orderBy: { sortOrder: "asc" },
            include: holidayKitInclude,
        });
        return { items };
    }

    async love(holidayId: string, userId: string) {
        const holiday = await this.prisma.holiday.findUnique({ where: { id: holidayId }, select: { id: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        await this.prisma.holidayLove.upsert({
            where: { userId_holidayId: { userId, holidayId } },
            create: { userId, holidayId },
            update: {},
        });
        const count = await this.prisma.holidayLove.count({ where: { holidayId } });
        return { loved: true, loveCount: count };
    }

    async unlove(holidayId: string, userId: string) {
        const holiday = await this.prisma.holiday.findUnique({ where: { id: holidayId }, select: { id: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        await this.prisma.holidayLove.deleteMany({ where: { userId, holidayId } });
        const count = await this.prisma.holidayLove.count({ where: { holidayId } });
        return { loved: false, loveCount: count };
    }
}
