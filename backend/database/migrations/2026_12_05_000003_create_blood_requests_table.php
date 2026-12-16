<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('blood_requests', function (Blueprint $table): void {
            $table->id();
            $table->string('patient', 70);
            $table->string('blood_group', 3);
            $table->string('hospital', 100);
            $table->string('city', 60);
            $table->unsignedTinyInteger('units');
            $table->string('urgency', 10);
            $table->string('needed_by', 80);
            $table->string('status', 10)->default('Open');
            $table->timestamps();

            $table->index(['status', 'urgency', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blood_requests');
    }
};
