import "dotenv/config";
import { readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import {
  assertPerformanceDatabase,
  getCliArgument,
  getPerformanceDatabaseUrl,
} from "./performance-safety";

type Registry = {
  runId: string;
  prefix: string;
  performanceUserId: string;
  performanceEmail: string;
  products: Array<{ id: string; sku: string; role: "query" | "movement" }>;
};

const main = async (): Promise<void> => {
  const runId = getCliArgument("--run-id");
  if (!runId) {
    throw new Error("Use --run-id with the performance run identifier.");
  }

  const connectionString = getPerformanceDatabaseUrl();

  const registryPath = resolve(process.cwd(), "results", "performance-run.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8")) as Registry;

  if (registry.runId !== runId) {
    throw new Error("The requested run ID does not match the prepared registry.");
  }

  const expectedPrefix = `PERF-${runId}-`;
  if (
    registry.prefix !== expectedPrefix ||
    !registry.performanceUserId ||
    registry.performanceEmail !== `perf-${runId}@stockflow.invalid` ||
    !Array.isArray(registry.products)
  ) {
    throw new Error("The performance registry failed the safety validation.");
  }

  const productIds = registry.products.map((product) => product.id);
  for (const product of registry.products) {
    if (!product.sku.startsWith(expectedPrefix)) {
      throw new Error("A registry SKU is outside the performance execution prefix.");
    }
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$connect();
    const currentDatabase = await prisma.$queryRaw<Array<{ database_name: string }>>`
      SELECT current_database() AS database_name
    `;

    assertPerformanceDatabase(currentDatabase[0]?.database_name);

    await prisma.$transaction(async (transaction) => {
      const performanceUser = await transaction.user.findUnique({
        where: { id: registry.performanceUserId },
        select: { id: true, email: true, role: true },
      });
      if (
        !performanceUser ||
        performanceUser.email !== registry.performanceEmail ||
        performanceUser.role !== "ADMIN"
      ) {
        throw new Error("The dedicated performance user failed cleanup validation.");
      }

      const registered = await transaction.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, sku: true },
      });

      if (registered.some((product) => !product.sku.startsWith(expectedPrefix))) {
        throw new Error("An existing SKU changed outside the execution prefix.");
      }

      const executionProducts = await transaction.product.findMany({
        where: { sku: { startsWith: expectedPrefix } },
        select: { id: true },
      });
      const executionProductIds = executionProducts.map((product) => product.id);

      await transaction.report.deleteMany({
        where: { generatedById: registry.performanceUserId },
      });

      await transaction.stockMovement.deleteMany({
        where: { productId: { in: executionProductIds } },
      });

      await transaction.session.deleteMany({
        where: { userId: registry.performanceUserId },
      });

      await transaction.product.deleteMany({
        where: {
          id: { in: executionProductIds },
          sku: { startsWith: expectedPrefix },
        },
      });

      await transaction.user.delete({ where: { id: registry.performanceUserId } });
    });

    await unlink(registryPath);
    console.log(`Cleaned performance run ${runId}.`);
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Cleanup failed.");
  process.exitCode = 1;
});
