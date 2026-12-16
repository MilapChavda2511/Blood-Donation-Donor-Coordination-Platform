<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BloodRequest extends Model
{
    protected $hidden = [
        'user_id',
    ];

    protected $fillable = [
        'patient',
        'blood_group',
        'hospital',
        'city',
        'units',
        'urgency',
        'needed_by',
        'user_id',
        'verification_status',
        'fulfilled_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'units' => 'integer',
            'fulfilled_at' => 'datetime',
        ];
    }

    public function responses(): HasMany
    {
        return $this->hasMany(BloodRequestResponse::class);
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
