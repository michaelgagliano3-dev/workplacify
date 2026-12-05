-- CreateEnum
CREATE TYPE "laptop_asset_status" AS ENUM ('ACTIVE', 'OUT_FOR_REPAIR', 'RETIRED');

-- CreateEnum
CREATE TYPE "laptop_issue_status" AS ENUM ('OPEN', 'RESOLVED');

-- CreateTable
CREATE TABLE "laptop_asset" (
    "id" TEXT NOT NULL,
    "asset_number" INTEGER NOT NULL,
    "status" "laptop_asset_status" NOT NULL DEFAULT 'ACTIVE',
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laptop_asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laptop_reservation" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "period" "ReservationPeriod" NOT NULL,
    "room_number" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laptop_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laptop_assignment" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "period" "ReservationPeriod" NOT NULL,
    "student_name" TEXT NOT NULL,
    "reservation_id" TEXT NOT NULL,
    "asset_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laptop_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laptop_issue_report" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "laptop_issue_status" NOT NULL DEFAULT 'OPEN',
    "asset_id" TEXT NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laptop_issue_report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "laptop_asset_organization_id_status_idx" ON "laptop_asset"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "laptop_asset_organization_id_asset_number_key" ON "laptop_asset"("organization_id", "asset_number");

-- CreateIndex
CREATE INDEX "laptop_reservation_organization_id_date_period_idx" ON "laptop_reservation"("organization_id", "date", "period");

-- CreateIndex
CREATE UNIQUE INDEX "laptop_reservation_teacher_id_date_period_key" ON "laptop_reservation"("teacher_id", "date", "period");

-- CreateIndex
CREATE INDEX "laptop_assignment_reservation_id_idx" ON "laptop_assignment"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "laptop_assignment_asset_id_date_period_key" ON "laptop_assignment"("asset_id", "date", "period");

-- CreateIndex
CREATE INDEX "laptop_issue_report_organization_id_status_idx" ON "laptop_issue_report"("organization_id", "status");

-- CreateIndex
CREATE INDEX "laptop_issue_report_asset_id_idx" ON "laptop_issue_report"("asset_id");

-- AddForeignKey
ALTER TABLE "laptop_asset" ADD CONSTRAINT "laptop_asset_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_reservation" ADD CONSTRAINT "laptop_reservation_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_reservation" ADD CONSTRAINT "laptop_reservation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_assignment" ADD CONSTRAINT "laptop_assignment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "laptop_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_assignment" ADD CONSTRAINT "laptop_assignment_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "laptop_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_issue_report" ADD CONSTRAINT "laptop_issue_report_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "laptop_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_issue_report" ADD CONSTRAINT "laptop_issue_report_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laptop_issue_report" ADD CONSTRAINT "laptop_issue_report_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
