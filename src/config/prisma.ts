import { PrismaClient } from '@prisma/client';

// Single shared PrismaClient instance (replaces Django ORM)
export const prisma = new PrismaClient();
