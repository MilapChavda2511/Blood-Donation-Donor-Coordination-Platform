<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BloodRequest;
use App\Models\BloodRequestResponse;
use App\Models\Donor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BloodRequestController extends Controller
{
    public function index(): JsonResponse
    {
        $viewer = Auth::guard('sanctum')->user();
        $query = $this->requestBoardQuery();

        if ($viewer) {
            $query->withExists([
                'responses as has_responded' => fn (Builder $responses) => $responses->where('user_id', $viewer->id)
                    ->where('status', 'Pending'),
            ])->withExists([
                'responses as has_donated' => fn (Builder $responses) => $responses->where('user_id', $viewer->id)
                    ->where('status', 'Accepted'),
            ])->withExists([
                'user as is_owner' => fn (Builder $users) => $users->whereKey($viewer->id),
            ]);
        }

        $bloodRequests = $query->get();
        $pendingDonors = $viewer
            ? BloodRequestResponse::query()
                ->whereIn('blood_request_id', $bloodRequests->modelKeys())
                ->where('user_id', $viewer->id)
                ->where('status', 'Pending')
                ->get(['blood_request_id', 'donor_id'])
                ->groupBy('blood_request_id')
                ->map(fn ($responses): array => $responses->pluck('donor_id')->filter()->map(fn ($id): int => (int) $id)->values()->all())
            : collect();

        return response()->json($bloodRequests->map(function (BloodRequest $bloodRequest) use ($viewer, $pendingDonors): array {
            return [
                ...$this->requestPayload($bloodRequest, $viewer?->id),
                'pending_donor_ids' => $pendingDonors->get($bloodRequest->id, []),
            ];
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient' => ['required', 'string', 'max:70'],
            'blood_group' => ['required', 'string', Rule::in(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])],
            'hospital' => ['required', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:60'],
            'units' => ['required', 'integer', 'min:1', 'max:4'],
            'urgency' => ['required', 'string', Rule::in(['Urgent', 'Normal'])],
            'needed_by' => ['required', 'string', 'max:80'],
        ]);

        $bloodRequest = $request->user()->bloodRequests()->create([
            ...$validated,
            'status' => 'Open',
            'verification_status' => 'Unverified',
        ]);

        return response()->json($this->requestPayload($bloodRequest, $request->user()->id), 201);
    }

    public function owned(Request $request): JsonResponse
    {
        $requests = $this->requestBoardQuery()
            ->where('user_id', $request->user()->id)
            ->with(['responses' => fn ($responses) => $responses
                ->whereIn('status', ['Pending', 'Accepted'])
                ->with('donor')
                ->latest()])
            ->latest()
            ->get()
            ->map(function (BloodRequest $bloodRequest) use ($request): array {
                $payload = $this->requestPayload($bloodRequest, $request->user()->id);
                $payload['responses'] = $bloodRequest->responses->map(function (BloodRequestResponse $response): array {
                    $accepted = $response->status === 'Accepted' && $response->contact_sharing_consent;

                    return [
                        'id' => $response->id,
                        'status' => $response->status,
                        'units_offered' => $response->units_offered,
                        'units_accepted' => $response->units_accepted,
                        'created_at' => $response->created_at,
                        'donor_name' => $accepted ? $response->donor?->name : 'Community donor',
                        'donor_phone' => $accepted ? $response->donor?->phone : null,
                    ];
                })->values();

                return $payload;
            });

        return response()->json($requests);
    }

    public function myOffers(Request $request): JsonResponse
    {
        $offers = BloodRequestResponse::query()
            ->with(['bloodRequest.user', 'donor'])
            ->where('user_id', $request->user()->id)
            ->latest()
            ->get()
            ->map(function (BloodRequestResponse $response): array {
                $bloodRequest = $response->bloodRequest;
                $accepted = $response->status === 'Accepted' && $response->contact_sharing_consent;

                return [
                    'id' => $response->id,
                    'donor_name' => $response->donor?->name,
                    'status' => $response->status,
                    'units_offered' => $response->units_offered,
                    'units_accepted' => $response->units_accepted,
                    'created_at' => $response->created_at,
                    'request' => [
                        'id' => $bloodRequest->id,
                        'blood_group' => $bloodRequest->blood_group,
                        'hospital' => $bloodRequest->hospital,
                        'city' => $bloodRequest->city,
                        'units' => $bloodRequest->units,
                        'status' => $bloodRequest->status,
                    ],
                    'requester_email' => $accepted ? $bloodRequest->user?->email : null,
                ];
            });

        return response()->json($offers);
    }

    public function respond(Request $request, BloodRequest $bloodRequest): JsonResponse
    {
        if (! $bloodRequest->user_id) {
            return response()->json(['message' => 'This older request has no account owner and cannot accept private offers.'], 409);
        }

        if ($bloodRequest->user_id === $request->user()->id) {
            return response()->json(['message' => 'You cannot offer help on your own request.'], 403);
        }

        if ($bloodRequest->status !== 'Open') {
            return response()->json(['message' => 'This blood request is no longer open.'], 409);
        }

        return DB::transaction(function () use ($request, $bloodRequest): JsonResponse {
            $lockedRequest = BloodRequest::query()->lockForUpdate()->findOrFail($bloodRequest->id);

            if ($lockedRequest->status !== 'Open') {
                return response()->json(['message' => 'This blood request is no longer open.'], 409);
            }

            $validated = $request->validate([
                'donor_id' => ['required', 'integer', Rule::exists('donors', 'id')->where('user_id', $request->user()->id)],
                'units_offered' => ['required', 'integer', 'min:1'],
                'contact_sharing_consent' => ['required', 'accepted'],
            ]);

            $donor = Donor::query()
                ->where('user_id', $request->user()->id)
                ->whereKey($validated['donor_id'])
                ->lockForUpdate()
                ->firstOrFail();
            if (! $donor?->available) {
                return response()->json(['message' => 'Create a donor profile and mark yourself available before offering help.'], 403);
            }

            if ($lockedRequest->responses()
                ->where('donor_id', $donor->id)
                ->where('status', 'Pending')
                ->exists()) {
                return response()->json(['message' => 'This donor already has an offer pending for this request.'], 409);
            }

            $acceptedUnits = (int) $lockedRequest->responses()
                ->where('status', 'Accepted')
                ->sum('units_accepted');
            $remaining = $lockedRequest->units - $acceptedUnits;
            if ($remaining < 1) {
                return response()->json(['message' => 'This request has already received all needed units.'], 409);
            }

            validator(['units_offered' => $validated['units_offered']], [
                'units_offered' => ['integer', 'min:1', 'max:'.$remaining],
            ])->validate();

            $lockedRequest->responses()->create([
                ...$validated,
                'user_id' => $request->user()->id,
            ]);

            return response()->json([
                'message' => 'Your offer was sent. Your contact details will only be shared if the requester accepts.',
                'created' => true,
            ], 201);
        });
    }

    public function acceptOffer(Request $request, BloodRequestResponse $response): JsonResponse
    {
        $validated = $request->validate([
            'units_accepted' => ['required', 'integer', 'min:1', 'max:'.$response->units_offered],
        ]);

        return DB::transaction(function () use ($request, $response, $validated): JsonResponse {
            $bloodRequest = BloodRequest::query()->lockForUpdate()->findOrFail($response->blood_request_id);
            $offer = BloodRequestResponse::query()->lockForUpdate()->findOrFail($response->id);

            if ($bloodRequest->user_id !== $request->user()->id) {
                abort(403, 'Only the request owner can accept an offer.');
            }

            if ($bloodRequest->status !== 'Open' || $offer->status !== 'Pending') {
                return response()->json(['message' => 'This offer can no longer be accepted.'], 409);
            }

            if (! $offer->contact_sharing_consent) {
                return response()->json(['message' => 'The donor has not consented to share contact details.'], 409);
            }

            $donor = Donor::query()
                ->whereKey($offer->donor_id)
                ->where('user_id', $offer->user_id)
                ->lockForUpdate()
                ->first();
            if (! $donor?->available) {
                $offer->update(['status' => 'Declined', 'contact_sharing_consent' => false]);

                return response()->json(['message' => 'The donor is no longer marked available.'], 409);
            }

            $acceptedUnits = (int) $bloodRequest->responses()
                ->where('status', 'Accepted')
                ->sum('units_accepted');
            $remaining = $bloodRequest->units - $acceptedUnits;
            if ($validated['units_accepted'] > $remaining) {
                return response()->json(['message' => "Only {$remaining} unit(s) remain to be accepted."], 409);
            }

            $offer->update([
                'status' => 'Accepted',
                'units_accepted' => $validated['units_accepted'],
                'accepted_at' => now(),
            ]);

            if ($acceptedUnits + $validated['units_accepted'] >= $bloodRequest->units) {
                $bloodRequest->update(['status' => 'Matched']);
                $bloodRequest->responses()
                    ->where('status', 'Pending')
                    ->update(['status' => 'Declined', 'contact_sharing_consent' => false]);
            }

            return response()->json(['message' => 'Offer accepted. Contact details are now available to both parties.']);
        });
    }

    public function declineOffer(Request $request, BloodRequestResponse $response): JsonResponse
    {
        return DB::transaction(function () use ($request, $response): JsonResponse {
            $bloodRequest = BloodRequest::query()->lockForUpdate()->findOrFail($response->blood_request_id);
            $offer = BloodRequestResponse::query()->lockForUpdate()->findOrFail($response->id);

            if ($bloodRequest->user_id !== $request->user()->id) {
                abort(403, 'Only the request owner can decline an offer.');
            }
            if ($offer->status !== 'Pending') {
                return response()->json(['message' => 'This offer is no longer pending.'], 409);
            }

            $offer->update(['status' => 'Declined', 'contact_sharing_consent' => false]);

            return response()->json(['message' => 'Offer declined.']);
        });
    }

    public function verify(Request $request, BloodRequest $bloodRequest): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only a configured LifeLink admin can verify hospital details.');
        $validated = $request->validate([
            'verification_status' => ['required', Rule::in(['Unverified', 'Hospital details confirmed'])],
        ]);
        $bloodRequest->update($validated);

        return response()->json(['message' => 'Request verification status updated.']);
    }

    public function fulfill(Request $request, BloodRequest $bloodRequest): JsonResponse
    {
        abort_unless(
            $request->user()->isAdmin() || $bloodRequest->user_id === $request->user()->id,
            403,
            'Only the request owner or a configured LifeLink admin can mark it fulfilled.'
        );

        if ($bloodRequest->status === 'Fulfilled') {
            return response()->json(['message' => 'This request is already fulfilled.']);
        }

        $bloodRequest->update([
            'status' => 'Fulfilled',
            'fulfilled_at' => now(),
        ]);
        $bloodRequest->responses()
            ->where('status', 'Pending')
            ->update(['status' => 'Declined', 'contact_sharing_consent' => false]);

        return response()->json(['message' => 'Request marked as fulfilled.']);
    }

    private function requestBoardQuery(): Builder
    {
        $activeOffers = fn (Builder $responses) => $responses->whereIn('status', ['Pending', 'Accepted']);

        return BloodRequest::query()
            ->withCount(['responses as responses_count' => $activeOffers])
            ->withSum(['responses as offered_units' => $activeOffers], 'units_offered')
            ->withSum([
                'responses as accepted_units' => fn (Builder $responses) => $responses->where('status', 'Accepted'),
            ], 'units_accepted');
    }

    private function requestPayload(BloodRequest $bloodRequest, ?int $viewerId): array
    {
        $isOwner = $viewerId !== null && $bloodRequest->user_id === $viewerId;
        $acceptedUnits = (int) $bloodRequest->accepted_units;

        return [
            'id' => $bloodRequest->id,
            'patient' => $isOwner ? $bloodRequest->patient : 'Community request',
            'blood_group' => $bloodRequest->blood_group,
            'hospital' => $bloodRequest->hospital,
            'city' => $bloodRequest->city,
            'units' => $bloodRequest->units,
            'urgency' => $bloodRequest->urgency,
            'needed_by' => $bloodRequest->needed_by,
            'status' => $bloodRequest->status,
            'verification_status' => $bloodRequest->verification_status,
            'fulfilled_at' => $bloodRequest->fulfilled_at,
            'created_at' => $bloodRequest->created_at,
            'responses_count' => (int) $bloodRequest->responses_count,
            'offered_units' => (int) $bloodRequest->offered_units,
            'accepted_units' => $acceptedUnits,
            'remaining_units' => max(0, $bloodRequest->units - $acceptedUnits),
            'has_donated' => (bool) ($bloodRequest->has_donated ?? false),
            'is_owner' => $isOwner,
            'is_contactable' => $bloodRequest->user_id !== null,
            'has_responded' => (bool) ($bloodRequest->has_responded ?? false),
        ];
    }
}
