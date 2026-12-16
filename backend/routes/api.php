<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BloodRequestController;
use App\Http\Controllers\Api\DonorController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::get('/donors', [DonorController::class, 'index']);
    Route::get('/blood-requests', [BloodRequestController::class, 'index']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me/donors', [DonorController::class, 'showMine']);
        Route::patch('/me/donors/{donor}', [DonorController::class, 'updateMine']);
        Route::post('/donors', [DonorController::class, 'store'])->middleware('throttle:10,1');
        Route::post('/blood-requests', [BloodRequestController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/my/blood-requests', [BloodRequestController::class, 'owned']);
        Route::get('/my/offers', [BloodRequestController::class, 'myOffers']);
        Route::post('/blood-requests/{bloodRequest}/responses', [BloodRequestController::class, 'respond'])
            ->middleware('throttle:10,1');
        Route::post('/blood-request-responses/{response}/accept', [BloodRequestController::class, 'acceptOffer']);
        Route::post('/blood-request-responses/{response}/decline', [BloodRequestController::class, 'declineOffer']);
        Route::patch('/blood-requests/{bloodRequest}/verification', [BloodRequestController::class, 'verify']);
        Route::post('/blood-requests/{bloodRequest}/fulfill', [BloodRequestController::class, 'fulfill']);
    });
});
