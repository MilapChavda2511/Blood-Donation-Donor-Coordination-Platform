<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('blood_request_responses', function (Blueprint $table): void {
            $table->unsignedTinyInteger('units_offered')->default(1);
            $table->unsignedTinyInteger('units_accepted')->nullable();
            $table->string('status', 10)->default('Pending');
            $table->boolean('contact_sharing_consent')->default(false);
            $table->timestamp('accepted_at')->nullable();
            $table->index(['blood_request_id', 'status']);
        });

        DB::table('blood_request_responses')
            ->where('contact_sharing_consent', false)
            ->update(['status' => 'Declined']);
    }

    public function down(): void
    {
        Schema::table('blood_request_responses', function (Blueprint $table): void {
            $table->dropIndex(['blood_request_id', 'status']);
            $table->dropColumn([
                'units_offered',
                'units_accepted',
                'status',
                'contact_sharing_consent',
                'accepted_at',
            ]);
        });
    }
};
