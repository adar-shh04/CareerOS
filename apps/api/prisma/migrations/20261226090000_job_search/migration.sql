-- Job search: where each workspace can work, and which countries a job is open
-- to. Additive only; existing jobs get "not known" (empty countries).

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "countries" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "worldwide" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "job_searches" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "home_country" TEXT NOT NULL,
    "home_city" TEXT,
    "countries" JSONB NOT NULL,
    "cities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "remote" TEXT NOT NULL,
    "roles" TEXT[],
    "level" TEXT NOT NULL,
    "automatic" BOOLEAN NOT NULL DEFAULT true,
    "monthly_limit_usd" DOUBLE PRECISION NOT NULL DEFAULT 4,
    "running_since" TIMESTAMP(3),
    "last_run_at" TIMESTAMP(3),
    "last_report" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_searches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_searches_organization_id_key" ON "job_searches"("organization_id");

-- AddForeignKey
ALTER TABLE "job_searches" ADD CONSTRAINT "job_searches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
