<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Models\User;

Artisan::command('lifelink:grant-admin {email}', function (string $email): int {
    $user = User::query()->where('email', strtolower(trim($email)))->first();
    if (! $user) {
        $this->error('No LifeLink account exists for that email.');

        return 1;
    }

    $user->forceFill(['is_admin' => true])->save();
    $this->info("Admin access granted to {$user->email}.");

    return 0;
})->purpose('Grant LifeLink administrator access to an existing account');

Artisan::command('lifelink:status', function (): void {
    $this->info('LifeLink API is ready.');
})->purpose('Check that the LifeLink API command runner is available');

Artisan::command('lifelink:send-donor-readiness-reminders', function (): int {
    if (config('mail.default') !== 'smtp' || ! config('mail.mailers.smtp.host')) {
        $this->error('Configure an SMTP mailer before sending donor readiness reminders.');

        return 1;
    }

    $sent = 0;
    \App\Models\Donor::query()
        ->with('user')
        ->where('email_reminders', true)
        ->whereNotNull('user_id')
        ->whereNotNull('next_readiness_reminder_at')
        ->where('next_readiness_reminder_at', '<=', now())
        ->chunkById(100, function ($donors) use (&$sent): void {
            foreach ($donors as $donor) {
                if (! $donor->user) {
                    continue;
                }

                \Illuminate\Support\Facades\Mail::raw(
                    "Hi {$donor->user->name},\n\nPlease review your LifeLink donor availability and update it if needed. This is only an availability reminder; donation eligibility must be assessed by qualified healthcare professionals.\n\nUpdate your profile: ".rtrim(config('app.frontend_url'), '/').'/donor-settings',
                    function ($message) use ($donor): void {
                        $message->to($donor->user->email)
                            ->subject('Please review your LifeLink donor availability');
                    }
                );

                $donor->forceFill([
                    'next_readiness_reminder_at' => now()->addDays($donor->reminder_interval_days),
                ])->save();
                $sent++;
            }
        });

    $this->info("Sent {$sent} donor readiness reminder(s).");

    return 0;
})->purpose('Email donors who opted in to periodic availability reminders');

Schedule::command('lifelink:send-donor-readiness-reminders')->dailyAt('09:00');
