# Architecture and next phases

## Customer and installer boundary

This application is a customer companion, not a CRM. An authenticated customer should only see installations the SegmiQ backend has authorized for their session. The demo account is one example customer who owns two homes, each installed and serviced by a different installer, so each home carries its own installer/customer scope. Home switching must never become unrestricted production tenant switching.

Repository calls carry explicit installer/customer scope where needed, and the cache primary key includes installer, customer and installation. Switching a demo installer clears customer-bound screen state and cache. Leaving demo also clears customer content.

Client scoping is not authorization. Future backend endpoints must derive permissions from the authenticated session and verify resource ownership on every request. A client-supplied installer/customer ID is never proof of permission.

## Backend integration

The Retrofit interfaces are proposed contracts, not claims about existing services. Implement authentication/session expiry, backend-authorized installation selection, telemetry, payments, documents and support in a production repository. Inject a validated HTTPS host and a secure session provider only once those services exist.

Deye and Growatt account credentials, vendor tokens, refresh scheduling and integration code belong exclusively on the backend. The app must never call vendor APIs with customer or installer vendor credentials. Do not embed service-role keys or expose unrestricted database access.

Telemetry must include source timestamps, availability and freshness. Derive freshness using a product-approved timeout; stale data cannot prove current safety or health. Keep live, stale, unavailable and demo readings separate. Align power/energy units and timezone on the backend. Verified savings require an agreed baseline, actual tariff and self-consumption/export accounting.

Use short-lived authorized document downloads, validated content types and explicit customer actions to open/share files. No sensitive documents are cached in this phase. Real payments require a secure backend payment flow and reconciliation.

## Local storage

DataStore holds preferences only, not credentials. Room has a prepared telemetry cache and DAO. Enable encrypted/session-aware caching, retention and logout cleanup as part of production integration. Demo offline state does not represent an actual network or Room read.

## Follow-on phases

1. Verify all screens on compact phones, large font settings, rotation, tablets and with the IME open; refine against the original mockup.
2. Agree and implement authenticated SegmiQ API contracts, tenant authorization, error mapping and secure session handling.
3. Implement backend Deye/Growatt adapters and telemetry freshness rules; add cache synchronization with provenance and timestamps.
4. Implement real documents, invoice settlement, support/maintenance workflows and push registration.
5. Add integration, accessibility, navigation, screenshot and device tests; release signing, CI, localization, observability and privacy review.

Current interface text is English, currency examples are USD, and all companies, readings, invoices and warranties are illustrative.
