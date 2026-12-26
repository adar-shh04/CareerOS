-- Gmail tracking: the connected mailbox, the job emails read from it, and who
-- made each stage change.
--
-- Non-destructive and additive: two new tables and one column with a default.
-- Every existing history row was made by hand, which is what 'user' means.

-- AlterTable
ALTER TABLE "application_status_history" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- CreateTable
CREATE TABLE "gmail_accounts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "email_address" TEXT NOT NULL,
    "encrypted_token" TEXT NOT NULL,
    "token_iv" TEXT NOT NULL,
    "token_auth_tag" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "use_ai" BOOLEAN NOT NULL DEFAULT false,
    "synced_through" TIMESTAMP(3),
    "last_synced_at" TIMESTAMP(3),
    "last_error" TEXT,
    "sync_started_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gmail_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_events" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "application_id" UUID,
    "gmail_message_id" TEXT NOT NULL,
    "gmail_thread_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "from_name" TEXT NOT NULL,
    "from_address" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "company" TEXT,
    "role" TEXT,
    "details" JSONB NOT NULL DEFAULT '[]',
    "state" TEXT NOT NULL,
    "review_reason" TEXT,
    "previous_status" TEXT,
    "new_status" TEXT,
    "created_application" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gmail_accounts_organization_id_key" ON "gmail_accounts"("organization_id");

-- CreateIndex
CREATE INDEX "gmail_accounts_user_id_idx" ON "gmail_accounts"("user_id");

-- CreateIndex
CREATE INDEX "email_events_organization_id_state_idx" ON "email_events"("organization_id", "state");

-- CreateIndex
CREATE INDEX "email_events_application_id_idx" ON "email_events"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "email_events_organization_id_gmail_message_id_key" ON "email_events"("organization_id", "gmail_message_id");

-- AddForeignKey
ALTER TABLE "gmail_accounts" ADD CONSTRAINT "gmail_accounts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gmail_accounts" ADD CONSTRAINT "gmail_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_events" ADD CONSTRAINT "email_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_events" ADD CONSTRAINT "email_events_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

