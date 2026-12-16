<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BloodRequestResponse extends Model
{
    protected $fillable = [
        'blood_request_id',
        'user_id',
        'donor_id',
        'units_offered',
        'units_accepted',
        'status',
        'contact_sharing_consent',
        'accepted_at',
    ];

    protected $hidden = [
        'user_id',
        'donor_id',
        'contact_sharing_consent',
    ];

    protected function casts(): array
    {
        return [
            'units_offered' => 'integer',
            'units_accepted' => 'integer',
            'contact_sharing_consent' => 'boolean',
            'accepted_at' => 'datetime',
        ];
    }

    public function bloodRequest(): BelongsTo
    {
        return $this->belongsTo(BloodRequest::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function donor(): BelongsTo
    {
        return $this->belongsTo(Donor::class);
    }
}
