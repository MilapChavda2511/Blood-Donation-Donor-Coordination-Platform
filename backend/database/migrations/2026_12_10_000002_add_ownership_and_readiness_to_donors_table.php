<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('donors', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->boolean('email_reminders')->default(false);
            $table->unsignedTinyInteger('reminder_interval_days')->default(30);
            $table->timestamp('availability_reviewed_at')->nullable();
            $table->timestamp('next_readiness_reminder_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('donors', function (Blueprint $table): void {
            $table->dropForeign(['user_id']);
            $table->dropUnique(['user_id']);
            $table->dropColumn([
                'user_id',
                'email_reminders',
                'reminder_interval_days',
                'availability_reviewed_at',
                'next_readiness_reminder_at',
            ]);
        });
    }
};
