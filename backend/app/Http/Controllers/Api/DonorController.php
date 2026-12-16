<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DonorController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            Donor::query()->where('directory_consent', true)->latest()->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:70'],
            'blood_group' => ['required', 'string', Rule::in(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])],
            'city' => ['required', 'string', 'max:60'],
            'area' => ['required', 'string', 'max:80'],
            'age' => ['required', 'integer', 'min:18', 'max:100'],
            'phone' => ['required', 'string', 'max:20'],
            'available' => ['required', 'boolean'],
            'directory_consent' => ['required', 'accepted'],
            'email_reminders' => ['required', 'boolean'],
            'reminder_interval_days' => ['required', 'integer', Rule::in([30, 60, 90])],
        ]);

        $reviewedAt = now();
        $donor = $request->user()->donors()->create([
            ...$validated,
            'availability_reviewed_at' => $reviewedAt,
            'next_readiness_reminder_at' => $validated['email_reminders']
                ? $reviewedAt->copy()->addDays($validated['reminder_interval_days'])
                : null,
        ]);

        return response()->json($this->ownerPayload($donor), 201);
    }

    public function showMine(Request $request): JsonResponse
    {
        return response()->json([
            'donors' => $request->user()->donors()->latest()->get()->map(
                fn (Donor $donor): array => $this->ownerPayload($donor)
            ),
        ]);
    }

    public function updateMine(Request $request, Donor $donor): JsonResponse
    {
        abort_unless($donor->user_id === $request->user()->id, 404);
        $validated = $request->validate([
            'available' => ['required', 'boolean'],
            'email_reminders' => ['required', 'boolean'],
            'reminder_interval_days' => ['required', 'integer', Rule::in([30, 60, 90])],
        ]);

        $reviewedAt = now();
        $donor->forceFill([
            ...$validated,
            'availability_reviewed_at' => $reviewedAt,
            'next_readiness_reminder_at' => $validated['email_reminders'] && $reviewedAt
                ? $reviewedAt->copy()->addDays($validated['reminder_interval_days'])
                : null,
        ])->save();

        if (! $donor->available) {
            $donor->user->bloodRequestResponses()
                ->where('status', 'Pending')
                ->where('donor_id', $donor->id)
                ->update(['status' => 'Declined', 'contact_sharing_consent' => false]);
        }

        return response()->json($this->ownerPayload($donor->refresh()));
    }

    private function ownerPayload(Donor $donor): array
    {
        return [
            'id' => $donor->id,
            'name' => $donor->name,
            'blood_group' => $donor->blood_group,
            'city' => $donor->city,
            'area' => $donor->area,
            'available' => $donor->available,
            'verified' => $donor->verified,
            'created_at' => $donor->created_at,
            'email_reminders' => $donor->email_reminders,
            'reminder_interval_days' => $donor->reminder_interval_days,
            'availability_reviewed_at' => $donor->availability_reviewed_at,
        ];
    }
}
