-- CreateEnum
CREATE TYPE "ReservationPeriod" AS ENUM ('P1', 'P2', 'P3', 'P4');

-- CreateEnum
CREATE TYPE "StudentSupportType" AS ENUM ('QUIET_WORKSPACE', 'ASSISTIVE_TECHNOLOGY', 'INDIVIDUAL_SUPPORT');

-- CreateTable
CREATE TABLE "room_reservation" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "room_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_reservation" (
    "id" TEXT NOT NULL,
    "reservation_id" TEXT NOT NULL,
    "period" "ReservationPeriod" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserved_student" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "support_type" "StudentSupportType" NOT NULL,
    "support_notes" TEXT,
    "period_reservation_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reserved_student_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "room_reservation_organization_id_date_idx" ON "room_reservation"("organization_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "room_reservation_teacher_id_date_key" ON "room_reservation"("teacher_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "period_reservation_reservation_id_period_key" ON "period_reservation"("reservation_id", "period");

-- AddForeignKey
ALTER TABLE "room_reservation" ADD CONSTRAINT "room_reservation_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_reservation" ADD CONSTRAINT "room_reservation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_reservation" ADD CONSTRAINT "period_reservation_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "room_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserved_student" ADD CONSTRAINT "reserved_student_period_reservation_id_fkey" FOREIGN KEY ("period_reservation_id") REFERENCES "period_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
