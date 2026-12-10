# Bugfix Requirements Document

## Introduction

This document captures the requirements for fixing three defects in the OVDS mobile app's VAT Filing Detail screen (`VatFilingDetailScreen`), the screen a taxpayer reaches by tapping a filing in the VAT Filings list. The screen shows a single filing's summary, dates, and status, and offers a "Submit Filing" action for filings in `PENDING` status.

The three defects are: (1) the screen's route and navigation are typed against the wrong navigator, so the screen does not type-check; (2) opening the screen through a deep link crashes it, because a deep link provides only a filing identifier while the screen expects a full filing object; and (3) the "Submit Filing" action posts the filing's identifier to a backend submission endpoint that operates on a different data model than the ledger the filing was loaded from, so the submission never succeeds. Together these defects block a taxpayer from submitting a VAT filing on mobile, make one entry path crash, and break the build's type-safety for the screen.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the VAT Filing Detail screen is type-checked or compiled THEN the system fails the type-check, because the screen declares its route and navigation types against a navigator param list that does not contain the `VatFilingDetail` route (that route belongs to a different navigator), so the route parameter and navigation objects are typed against the wrong stack.

1.2 WHEN the app is opened through a deep link or universal link that resolves to the VAT Filing Detail route carrying only a filing identifier (for example a path of the form `vat/filings/:id`) THEN the system passes only that identifier as the route parameter and no full filing object, and the screen reads fields off the missing filing object, throwing an error that crashes the screen.

1.3 WHEN a taxpayer taps "Submit Filing" on a `PENDING` VAT filing loaded from the company filing ledger THEN the system sends the filing's identifier to a backend submission endpoint that operates on a different data model than the company filing ledger the filing came from, so the backend cannot resolve the filing identifier and returns a "not found" error (and, even if it could resolve it, would reject the filing because that endpoint only accepts filings in a `DRAFT` or `PENDING_REVIEW` status while the filing carries a `PENDING` status), and the screen shows "Submit Failed".

### Expected Behavior (Correct)

2.1 WHEN the VAT Filing Detail screen is type-checked or compiled THEN the system SHALL type-check successfully, with the route and navigation types referencing the navigator param list that actually declares the `VatFilingDetail` route, so the filing route parameter is correctly typed.

2.2 WHEN the app is opened through a deep link or universal link that resolves to the VAT Filing Detail route carrying only a filing identifier THEN the system SHALL load the filing from the backend using that identifier (or present a clear loading or error state if the filing cannot be loaded) instead of crashing on a missing filing object.

2.3 WHEN a taxpayer taps "Submit Filing" on a `PENDING` VAT filing loaded from the company filing ledger THEN the system SHALL submit the filing through the submission path that operates on the same company filing ledger the filing was loaded from, accepting the filing's `PENDING` status, so the submission succeeds without a "not found" or status-rejection error.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a user taps a filing card in the in-app VAT Filings list THEN the system SHALL CONTINUE TO open the VAT Filing Detail screen with the full filing object passed from the list and render the detail without a network re-fetch for that common case.

3.2 WHEN the displayed filing has a status other than `PENDING` THEN the system SHALL CONTINUE TO hide the "Submit Filing" action, so only `PENDING` filings offer submission.

3.3 WHEN the user taps "Share Summary" THEN the system SHALL CONTINUE TO open the device share sheet with a text summary of the filing.

3.4 WHEN the filing detail is displayed THEN the system SHALL CONTINUE TO render the filing summary (output VAT collected, input VAT credit, net VAT payable), the important dates (filing period, due date, filed-at and created timestamps when present), and the status badge as before.
