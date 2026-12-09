ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "buyer_last_read_at" timestamp with time zone;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "seller_last_read_at" timestamp with time zone;
