<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Donor extends Model
{
    protected $fillable = [
        'name',
        'blood_group',
        'city',
        'area',
        'age',
        'phone',
        'available',
        'directory_consent',
        'user_id',
        'email_reminders',
        'reminder_interval_days',
        'availability_reviewed_at',
        'next_readiness_reminder_at',
    ];

    protected $hidden = [
        'age',
        'phone',
        'directory_consent',
        'user_id',
        'email_reminders',
        'reminder_interval_days',
        'availability_reviewed_at',
        'next_readiness_reminder_at',
    ];

    protected function casts(): array
    {
        return [
            'available' => 'boolean',
            'verified' => 'boolean',
            'directory_consent' => 'boolean',
            'email_reminders' => 'boolean',
            'reminder_interval_days' => 'integer',
            'availability_reviewed_at' => 'datetime',
            'next_readiness_reminder_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
