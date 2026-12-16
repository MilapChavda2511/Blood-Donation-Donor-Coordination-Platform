<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('donors', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 70);
            $table->string('blood_group', 3);
            $table->string('city', 60);
            $table->string('area', 80);
            $table->unsignedTinyInteger('age');
            $table->string('phone', 20);
            $table->boolean('available')->default(true);
            $table->boolean('verified')->default(false);
            $table->timestamps();

            $table->index(['blood_group', 'city', 'available']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('donors');
    }
};
