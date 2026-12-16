<?php

namespace Database\Seeders;

use App\Models\BloodRequest;
use App\Models\Donor;
use Illuminate\Database\Seeder;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new \RuntimeException('Demo data can only be seeded in the local environment.');
        }

        $reviewedAt = now();
        $donors = [
            ['name' => 'Aarav Patel', 'blood_group' => 'O+', 'city' => 'Mumbai', 'area' => 'Bandra West', 'age' => 28, 'phone' => '+91-00000-00001', 'available' => true, 'verified' => false],
            ['name' => 'Mira Shah', 'blood_group' => 'A+', 'city' => 'Mumbai', 'area' => 'Andheri East', 'age' => 32, 'phone' => '+91-00000-00002', 'available' => true, 'verified' => false],
            ['name' => 'Kabir Khan', 'blood_group' => 'B-', 'city' => 'Pune', 'area' => 'Kothrud', 'age' => 25, 'phone' => '+91-00000-00003', 'available' => false, 'verified' => false],
            ['name' => 'Anaya Desai', 'blood_group' => 'AB+', 'city' => 'Ahmedabad', 'area' => 'Navrangpura', 'age' => 35, 'phone' => '+91-00000-00004', 'available' => true, 'verified' => false],
            ['name' => 'Rohan Mehta', 'blood_group' => 'O-', 'city' => 'New Delhi', 'area' => 'Dwarka', 'age' => 29, 'phone' => '+91-00000-00005', 'available' => true, 'verified' => false],
            ['name' => 'Diya Rao', 'blood_group' => 'B+', 'city' => 'Bengaluru', 'area' => 'Indiranagar', 'age' => 27, 'phone' => '+91-00000-00006', 'available' => false, 'verified' => false],
            ['name' => 'Ishaan Reddy', 'blood_group' => 'A-', 'city' => 'Hyderabad', 'area' => 'Madhapur', 'age' => 31, 'phone' => '+91-00000-00007', 'available' => true, 'verified' => false],
            ['name' => 'Nisha Iyer', 'blood_group' => 'O+', 'city' => 'Chennai', 'area' => 'Adyar', 'age' => 26, 'phone' => '+91-00000-00008', 'available' => true, 'verified' => false],
            ['name' => 'Arjun Sen', 'blood_group' => 'AB-', 'city' => 'Kolkata', 'area' => 'Salt Lake', 'age' => 34, 'phone' => '+91-00000-00009', 'available' => true, 'verified' => false],
        ];

        foreach ($donors as $donor) {
            Donor::query()->updateOrCreate(
                ['phone' => $donor['phone']],
                [
                    ...$donor,
                    'directory_consent' => true,
                    'email_reminders' => false,
                    'reminder_interval_days' => 30,
                    'availability_reviewed_at' => $reviewedAt,
                    'next_readiness_reminder_at' => null,
                    'user_id' => null,
                ]
            );
        }

        $requests = [
            ['patient' => 'Sample Patient 01', 'blood_group' => 'O+', 'hospital' => 'Demo City Hospital', 'city' => 'Mumbai', 'units' => 2, 'urgency' => 'Urgent', 'needed_by' => 'Today'],
            ['patient' => 'Sample Patient 02', 'blood_group' => 'A-', 'hospital' => 'Sample Medical Center', 'city' => 'Pune', 'units' => 1, 'urgency' => 'Urgent', 'needed_by' => 'Tomorrow'],
            ['patient' => 'Sample Patient 03', 'blood_group' => 'B+', 'hospital' => 'Demo City Hospital', 'city' => 'Ahmedabad', 'units' => 3, 'urgency' => 'Normal', 'needed_by' => 'Within 3 days'],
            ['patient' => 'Sample Patient 04', 'blood_group' => 'AB-', 'hospital' => 'Sample Medical Center', 'city' => 'New Delhi', 'units' => 1, 'urgency' => 'Normal', 'needed_by' => 'This week'],
            ['patient' => 'Sample Patient 05', 'blood_group' => 'O-', 'hospital' => 'Demo City Hospital', 'city' => 'Bengaluru', 'units' => 2, 'urgency' => 'Urgent', 'needed_by' => 'Today'],
            ['patient' => 'Sample Patient 06', 'blood_group' => 'B-', 'hospital' => 'Sample Medical Center', 'city' => 'Hyderabad', 'units' => 1, 'urgency' => 'Normal', 'needed_by' => 'Tomorrow'],
            ['patient' => 'Sample Patient 07', 'blood_group' => 'A+', 'hospital' => 'Demo City Hospital', 'city' => 'Chennai', 'units' => 2, 'urgency' => 'Urgent', 'needed_by' => 'Within 3 days'],
            ['patient' => 'Sample Patient 08', 'blood_group' => 'AB+', 'hospital' => 'Sample Medical Center', 'city' => 'Kolkata', 'units' => 1, 'urgency' => 'Normal', 'needed_by' => 'This week'],
        ];

        foreach ($requests as $request) {
            BloodRequest::query()->updateOrCreate(
                ['patient' => $request['patient']],
                [
                    ...$request,
                    'status' => 'Open',
                    'verification_status' => 'Unverified',
                    'fulfilled_at' => null,
                    'user_id' => null,
                ]
            );
        }
    }
}
