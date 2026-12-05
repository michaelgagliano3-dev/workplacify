-- DropIndex
DROP INDEX "laptop_asset_organization_id_asset_number_key";

-- CreateIndex
CREATE INDEX "laptop_asset_organization_id_asset_number_idx" ON "laptop_asset"("organization_id", "asset_number");
