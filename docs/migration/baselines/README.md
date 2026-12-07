# Baseline screenshots

Captured in Headless Chromium from two independent loopback runs. PHP uses a disposable MySQL account fixture. The browser blocked external requests, so typography uses the CSS fallbacks. See the [verification report](../BASELINE_VERIFICATION.md) for setup and limitations.

## Checked-in static demo

| Page | 1440 px | 1024 px | 768 px | 390 px |
| --- | --- | --- | --- | --- |
| Landing | [1440](static/landing-1440.png) | [1024](static/landing-1024.png) | [768](static/landing-768.png) | [390](static/landing-390.png) |
| Dashboard | [1440](static/dashboard-1440.png) | [1024](static/dashboard-1024.png) | [768](static/dashboard-768.png) | [390](static/dashboard-390.png) |
| Planner | [1440](static/planner-1440.png) | [1024](static/planner-1024.png) | [768](static/planner-768.png) | [390](static/planner-390.png) |

### Interaction and error states

- [Assignment dialog 1440](static/assignment-dialog-1440.png)
- [Assignment dialog 390](static/assignment-dialog-390.png)
- [Dashboard focus](static/dashboard-focus.png)
- [Mobile navigation](static/mobile-navigation.png)
- [Planner empty search](static/planner-empty-search.png)
- [Planner storage error](static/planner-storage-error.png)
- [Sample dialog 1440](static/sample-dialog-1440.png)
- [Sample dialog 390](static/sample-dialog-390.png)

## Routed PHP application

| Page | 1440 px | 1024 px | 768 px | 390 px |
| --- | --- | --- | --- | --- |
| Landing | [1440](php/landing-1440.jpg) | [1024](php/landing-1024.jpg) | [768](php/landing-768.jpg) | [390](php/landing-390.jpg) |
| Login | [1440](php/login-1440.jpg) | [1024](php/login-1024.jpg) | [768](php/login-768.jpg) | [390](php/login-390.jpg) |
| Register | [1440](php/register-1440.jpg) | [1024](php/register-1024.jpg) | [768](php/register-768.jpg) | [390](php/register-390.jpg) |
| Verify | [1440](php/verify-1440.jpg) | [1024](php/verify-1024.jpg) | [768](php/verify-768.jpg) | [390](php/verify-390.jpg) |
| Forgot | [1440](php/forgot-1440.jpg) | [1024](php/forgot-1024.jpg) | [768](php/forgot-768.jpg) | [390](php/forgot-390.jpg) |
| Reset | [1440](php/reset-1440.jpg) | [1024](php/reset-1024.jpg) | [768](php/reset-768.jpg) | [390](php/reset-390.jpg) |
| Welcome | [1440](php/welcome-1440.jpg) | [1024](php/welcome-1024.jpg) | [768](php/welcome-768.jpg) | [390](php/welcome-390.jpg) |
| Dashboard | [1440](php/dashboard-1440.jpg) | [1024](php/dashboard-1024.jpg) | [768](php/dashboard-768.jpg) | [390](php/dashboard-390.jpg) |
| Planner | [1440](php/planner-1440.jpg) | [1024](php/planner-1024.jpg) | [768](php/planner-768.jpg) | [390](php/planner-390.jpg) |
| Focus | [1440](php/focus-1440.jpg) | [1024](php/focus-1024.jpg) | [768](php/focus-768.jpg) | [390](php/focus-390.jpg) |
| Deadlines | [1440](php/deadlines-1440.jpg) | [1024](php/deadlines-1024.jpg) | [768](php/deadlines-768.jpg) | [390](php/deadlines-390.jpg) |
| Calendar | [1440](php/calendar-1440.jpg) | [1024](php/calendar-1024.jpg) | [768](php/calendar-768.jpg) | [390](php/calendar-390.jpg) |
| Profile | [1440](php/profile-1440.jpg) | [1024](php/profile-1024.jpg) | [768](php/profile-768.jpg) | [390](php/profile-390.jpg) |
| Subscription | [1440](php/subscription-1440.jpg) | [1024](php/subscription-1024.jpg) | [768](php/subscription-768.jpg) | [390](php/subscription-390.jpg) |
| Billing success | [1440](php/billing-success-1440.jpg) | [1024](php/billing-success-1024.jpg) | [768](php/billing-success-768.jpg) | [390](php/billing-success-390.jpg) |

### Interaction and error states

- [Account menu 1440](php/account-menu-1440.jpg)
- [Assignment dialog 1440](php/assignment-dialog-1440.jpg)
- [Assignment dialog 390](php/assignment-dialog-390.jpg)
- [Custom focus 1440](php/custom-focus-1440.jpg)
- [Custom focus 390](php/custom-focus-390.jpg)
- [Dashboard load error](php/dashboard-load-error.jpg)
- [Dashboard loading](php/dashboard-loading.jpg)
- [Google disabled](php/google-disabled.jpg)
- [Login error](php/login-error.jpg)
- [Logout dialog 1440](php/logout-dialog-1440.jpg)
- [Mobile navigation](php/mobile-navigation.jpg)
- [Notifications 1440](php/notifications-1440.jpg)
- [Notifications 390](php/notifications-390.jpg)
- [Profile upload error](php/profile-upload-error.jpg)
- [Profile upload success](php/profile-upload-success.jpg)
- [Register security 1440](php/register-security-1440.jpg)
- [Register security 390](php/register-security-390.jpg)
- [Sample dialog 1440](php/sample-dialog-1440.jpg)
- [Sample dialog 390](php/sample-dialog-390.jpg)
- [Subscription yearly USD](php/subscription-yearly-usd.jpg)

The routed PHP account menu and logout dialog were visible at desktop width. The menu toggle was hidden at 390 px. At a 390 px viewport, the PHP notifications and pricing captures measured 412 px and 399 px wide due to content overflow. Dashboard loading and API error screenshots used browser-side delay and failure to show the real PHP client states.

## Next.js identity comparisons

Each row pairs the routed PHP view with the Next.js view at the same width. Captures use fallback fonts and synthetic fixture data.

| View | PHP 1440 px | Next 1440 px | PHP 390 px | Next 390 px |
| --- | --- | --- | --- | --- |
| Login | [PHP desktop](php/login-1440.jpg) | [Next desktop](identity/login-1440.jpg) | [PHP phone](php/login-390.jpg) | [Next phone](identity/login-390.jpg) |
| Register | [PHP desktop](php/register-1440.jpg) | [Next desktop](identity/register-1440.jpg) | [PHP phone](php/register-390.jpg) | [Next phone](identity/register-390.jpg) |
| Register security | [PHP desktop](php/register-security-1440.jpg) | [Next desktop](identity/register-security-1440.jpg) | [PHP phone](php/register-security-390.jpg) | [Next phone](identity/register-security-390.jpg) |
| Forgot | [PHP desktop](php/forgot-1440.jpg) | [Next desktop](identity/forgot-1440.jpg) | [PHP phone](php/forgot-390.jpg) | [Next phone](identity/forgot-390.jpg) |
| Verify | [PHP desktop](php/verify-1440.jpg) | [Next desktop](identity/verify-1440.jpg) | [PHP phone](php/verify-390.jpg) | [Next phone](identity/verify-390.jpg) |
| Reset | [PHP desktop](php/reset-1440.jpg) | [Next desktop](identity/reset-1440.jpg) | [PHP phone](php/reset-390.jpg) | [Next phone](identity/reset-390.jpg) |
| Welcome | [PHP desktop](php/welcome-1440.jpg) | [Next desktop](identity/welcome-1440.jpg) | [PHP phone](php/welcome-390.jpg) | [Next phone](identity/welcome-390.jpg) |
| Profile | [PHP desktop](php/profile-1440.jpg) | [Next desktop](identity/profile-1440.jpg) | [PHP phone](php/profile-390.jpg) | [Next phone](identity/profile-390.jpg) |

The active Next.js flows also have desktop captures for [verification](identity/verify-active-1440.jpg) and [password recovery](identity/reset-active-1440.jpg).

## Workspace comparisons

Both implementations use the same account data, clock and viewport. These captures wait for the original entrance overlay to finish. The [pixel comparison report](workspace/comparison.json) records all 28 page pairs.

| Page | 1440 px | 1024 px | 768 px | 390 px |
| --- | --- | --- | --- | --- |
| Landing | [PHP](workspace/php/landing-1440.jpg) · [Next](workspace/next/landing-1440.jpg) | [PHP](workspace/php/landing-1024.jpg) · [Next](workspace/next/landing-1024.jpg) | [PHP](workspace/php/landing-768.jpg) · [Next](workspace/next/landing-768.jpg) | [PHP](workspace/php/landing-390.jpg) · [Next](workspace/next/landing-390.jpg) |
| Dashboard | [PHP](workspace/php/dashboard-1440.jpg) · [Next](workspace/next/dashboard-1440.jpg) | [PHP](workspace/php/dashboard-1024.jpg) · [Next](workspace/next/dashboard-1024.jpg) | [PHP](workspace/php/dashboard-768.jpg) · [Next](workspace/next/dashboard-768.jpg) | [PHP](workspace/php/dashboard-390.jpg) · [Next](workspace/next/dashboard-390.jpg) |
| Planner | [PHP](workspace/php/planner-1440.jpg) · [Next](workspace/next/planner-1440.jpg) | [PHP](workspace/php/planner-1024.jpg) · [Next](workspace/next/planner-1024.jpg) | [PHP](workspace/php/planner-768.jpg) · [Next](workspace/next/planner-768.jpg) | [PHP](workspace/php/planner-390.jpg) · [Next](workspace/next/planner-390.jpg) |
| Focus | [PHP](workspace/php/focus-1440.jpg) · [Next](workspace/next/focus-1440.jpg) | [PHP](workspace/php/focus-1024.jpg) · [Next](workspace/next/focus-1024.jpg) | [PHP](workspace/php/focus-768.jpg) · [Next](workspace/next/focus-768.jpg) | [PHP](workspace/php/focus-390.jpg) · [Next](workspace/next/focus-390.jpg) |
| Deadlines | [PHP](workspace/php/deadlines-1440.jpg) · [Next](workspace/next/deadlines-1440.jpg) | [PHP](workspace/php/deadlines-1024.jpg) · [Next](workspace/next/deadlines-1024.jpg) | [PHP](workspace/php/deadlines-768.jpg) · [Next](workspace/next/deadlines-768.jpg) | [PHP](workspace/php/deadlines-390.jpg) · [Next](workspace/next/deadlines-390.jpg) |
| Calendar | [PHP](workspace/php/calendar-1440.jpg) · [Next](workspace/next/calendar-1440.jpg) | [PHP](workspace/php/calendar-1024.jpg) · [Next](workspace/next/calendar-1024.jpg) | [PHP](workspace/php/calendar-768.jpg) · [Next](workspace/next/calendar-768.jpg) | [PHP](workspace/php/calendar-390.jpg) · [Next](workspace/next/calendar-390.jpg) |
| Subscription | [PHP](workspace/php/subscription-1440.jpg) · [Next](workspace/next/subscription-1440.jpg) | [PHP](workspace/php/subscription-1024.jpg) · [Next](workspace/next/subscription-1024.jpg) | [PHP](workspace/php/subscription-768.jpg) · [Next](workspace/next/subscription-768.jpg) | [PHP](workspace/php/subscription-390.jpg) · [Next](workspace/next/subscription-390.jpg) |
| Notifications | [PHP](workspace/php/notifications-1440.jpg) · [Next](workspace/next/notifications-1440.jpg) | [PHP](workspace/php/notifications-1024.jpg) · [Next](workspace/next/notifications-1024.jpg) | [PHP](workspace/php/notifications-768.jpg) · [Next](workspace/next/notifications-768.jpg) | [PHP](workspace/php/notifications-390.jpg) · [Next](workspace/next/notifications-390.jpg) |
| Assignment dialog | [PHP](workspace/php/assignment-dialog-1440.jpg) · [Next](workspace/next/assignment-dialog-1440.jpg) | [PHP](workspace/php/assignment-dialog-1024.jpg) · [Next](workspace/next/assignment-dialog-1024.jpg) | [PHP](workspace/php/assignment-dialog-768.jpg) · [Next](workspace/next/assignment-dialog-768.jpg) | [PHP](workspace/php/assignment-dialog-390.jpg) · [Next](workspace/next/assignment-dialog-390.jpg) |

| Additional state | PHP | Next |
| --- | --- | --- |
| Account menu at 1440 px | [PHP](workspace/php/account-menu-1440.jpg) | [Next](workspace/next/account-menu-1440.jpg) |
| Logout dialog at 1440 px | [PHP](workspace/php/logout-dialog-1440.jpg) | [Next](workspace/next/logout-dialog-1440.jpg) |
| Custom focus at 1440 px | [PHP](workspace/php/custom-focus-1440.jpg) | [Next](workspace/next/custom-focus-1440.jpg) |
| Custom focus at 390 px | [PHP](workspace/php/custom-focus-390.jpg) | [Next](workspace/next/custom-focus-390.jpg) |

The Next.js loading and error states use a controlled [workspace delay](workspace/next/dashboard-loading-1440.jpg) and [API failure](workspace/next/dashboard-error-1440.jpg).

## Phase 5 billing comparison

The Next.js images use the disposable billing fixture. Legacy pricing comes from Phase 4, while the public legacy success page comes from Phase 2.

| View | 1440 px | 1024 px | 768 px | 390 px |
| --- | --- | --- | --- | --- |
| PHP subscription | [1440](workspace/php/subscription-1440.jpg) | [1024](workspace/php/subscription-1024.jpg) | [768](workspace/php/subscription-768.jpg) | [390](workspace/php/subscription-390.jpg) |
| Next.js subscription | [1440](billing/subscription-1440.jpg) | [1024](billing/subscription-1024.jpg) | [768](billing/subscription-768.jpg) | [390](billing/subscription-390.jpg) |
| PHP billing success | [1440](php/billing-success-1440.jpg) | [1024](php/billing-success-1024.jpg) | [768](php/billing-success-768.jpg) | [390](php/billing-success-390.jpg) |
| Next.js billing success | [1440](billing/billing-success-1440.jpg) | [1024](billing/billing-success-1024.jpg) | [768](billing/billing-success-768.jpg) | [390](billing/billing-success-390.jpg) |

[Measured dimensions](billing/dimensions.json) · [Visual comparison notes](../BILLING_VERIFICATION.md#visual-comparison).

## Phase 7 audit captures

Fresh settled PHP and Next.js comparisons use the same fallback fonts and fixture. The representative pairs show PHP on the left. [Desktop dashboard](phase7/dashboard-1440.jpg) · [Mobile notifications](phase7/notifications-390.jpg) · [Mobile pricing](phase7/subscription-390.jpg) · [Pixel comparisons](phase7/visual-comparison.json) · [Browser audit data](phase7/browser-audit.json) · [Mobile sign-in](phase7/login-390.jpg) · [Mobile billing return](phase7/billing-success-390.jpg) · [Identity and billing dimensions](phase7/identity-billing-dimensions.json).
