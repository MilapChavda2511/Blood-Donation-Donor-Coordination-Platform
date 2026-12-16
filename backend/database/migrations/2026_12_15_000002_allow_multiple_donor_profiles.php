<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('donors', function (Blueprint $table): void {
            $table->index('user_id');
            $table->dropUnique(['user_id']);
        });

        Schema::table('blood_request_responses', function (Blueprint $table): void {
            $table->foreignId('donor_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
        });

        DB::table('blood_request_responses')
            ->whereNull('donor_id')
            ->update([
                'donor_id' => DB::raw('(SELECT id FROM donors WHERE donors.user_id = blood_request_responses.user_id ORDER BY id LIMIT 1)'),
            ]);
    }

    public function down(): void
    {
        $duplicateOwners = DB::table('donors')
            ->select('user_id')
            ->whereNotNull('user_id')
            ->groupBy('user_id')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($duplicateOwners) {
            throw new RuntimeException('Cannot roll back multiple donor profiles while accounts still own more than one profile.');
        }

        Schema::table('blood_request_responses', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('donor_id');
        });

        Schema::table('donors', function (Blueprint $table): void {
            $table->unique('user_id');
            $table->dropIndex(['user_id']);
        });
    }
};
