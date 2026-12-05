-- CreateEnum
CREATE TYPE "gym_reservation_period" AS ENUM ('LUNCH', 'AFTER_SCHOOL');

-- CreateTable
CREATE TABLE "gym_reservation" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "period" "gym_reservation_period" NOT NULL,
    "reason" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gym_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gym_reservation_slot" (
    "id" TEXT NOT NULL,
    "gym_reservation_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "period" "gym_reservation_period" NOT NULL,
    "gym_number" INTEGER NOT NULL,

    CONSTRAINT "gym_reservation_slot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gym_reservation_organization_id_date_idx" ON "gym_reservation"("organization_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "gym_reservation_slot_gym_reservation_id_gym_number_key" ON "gym_reservation_slot"("gym_reservation_id", "gym_number");

-- CreateIndex
CREATE UNIQUE INDEX "gym_reservation_slot_date_period_gym_number_key" ON "gym_reservation_slot"("date", "period", "gym_number");

-- AddForeignKey
ALTER TABLE "gym_reservation" ADD CONSTRAINT "gym_reservation_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_reservation" ADD CONSTRAINT "gym_reservation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_reservation_slot" ADD CONSTRAINT "gym_reservation_slot_gym_reservation_id_fkey" FOREIGN KEY ("gym_reservation_id") REFERENCES "gym_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
