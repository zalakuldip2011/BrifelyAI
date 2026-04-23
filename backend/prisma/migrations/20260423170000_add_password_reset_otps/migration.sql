CREATE TABLE "password_reset_otps" (
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "password_reset_otps_pkey" PRIMARY KEY ("email")
);

CREATE INDEX "password_reset_otps_expiresAt_idx" ON "password_reset_otps"("expiresAt");
