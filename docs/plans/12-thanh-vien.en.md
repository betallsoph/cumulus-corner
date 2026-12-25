# Plan: Members and the collection print

This file says what the backend for members consists of, where it runs, and how counting visits, keeping photos and printing a collection work. It is a design; there is no code yet. The file with the work steps is written when it is this part's turn.

Vietnamese version: [`12-thanh-vien.md`](12-thanh-vien.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source: `docs/cumulus-plan-context-global.docx`, sections 14.5 (collection), 14.1 (customer app), 10.2 (cloud), 9 (Zalo).
- Status: **the PO decided on 25/12:** there is a membership in the app; only members can see old photos again and open a collection; 4 visits earn one print (for now); for everyone else nothing changes; signing up is free with one photo kept per visit, and keeping the full set for a year stays 10k; a native iPhone app (Swift) comes first, a native Android app (Kotlin) later; until then the download page has a sign-up box for Android customers. Every other detail in this file is Claude's proposal.

---

## 1. What exists and what is missing

| Part | Where it runs | Status |
|---|---|---|
| Payment, tickets, staff board | the server in the shop | written |
| API gateway of the shop | the server in the shop | written |
| Photo upload, download page behind the QR code | cloud | the page is written and runs on fake data; the server is not written |
| **Members, visit count, collection** | cloud | missing |

Customers open the app at home, so the member part must run in the cloud. The server in the shop is not reachable from the internet.

## 2. Who gets what

| | Not a member | Member |
|---|---|---|
| Printed photos | yes | yes |
| Download link behind the QR code (packages with digital copies) | yes, 30 days | yes, 30 days |
| Old photos after 30 days | no, they are deleted | yes, one per visit |
| Full set kept for a year (10k) | no, sign up first | yes |
| Collection print | no | after 4 visits |

This way the shop never keeps photos for long of someone who has not agreed to it.

## 3. Where it runs

- **Database and sign-in**: Supabase (the PO chose it on 23/12). Row Level Security is on for every table with customer data.
- **API**: Cloudflare Workers, in TypeScript. The app and the download page call only this, never the database.
- **Photos**: Cloudflare R2, in a separate folder for photos that are kept long, so that the 30-day cleaner never touches them.
- **Code**: a new folder `services/cloud-services/member/`, with the contract in `shared-contracts/api/member.md`.
- **iPhone app**: Swift, reusing the booth's frame composing (`BoothSheets`) and effects (`BoothRender`). `BoothKit` declares iOS 27 but has only been built on macOS. Many customers' phones will not run iOS 27, so how far down it can go must be looked at.
- **Android app**: Kotlin, later, with the same backend and layout files. Effects written in Metal do not run on Android; they must be rewritten and their colors compared with the booth.

The shop always calls the cloud; the cloud never calls into the shop. Without internet the shop queues its messages and sends them later.

## 4. The steps a customer goes through

1. After the shoot, the last screen and the print carry the QR code of that visit.
2. The customer scans it. A phone with the app opens the app at that visit; a phone without it opens the download page. The app is the main place to get photos, and the page stays to invite customers there (decided by the PO on 25/12). They see their photos, with an invitation: "Sign up to keep your photos. After 4 visits you get a collection print."
3. They sign up with their phone number, type the code they receive, and agree to photos being kept. This happens in the app, or right in a sign-up box on the download page. That box lets Android customers be counted and keep their photos while the Android app does not exist yet.
4. That visit joins the account by itself. Earlier visits that are **still within 30 days** and were bought with the same number join too.
5. On the next visit, giving the phone number when buying the ticket is enough to be counted. If they forget, scanning the QR code does it.
6. After 4 visits the app shows a button to open the collection. The customer looks at it, swaps photos if they like, and gets a 6-digit code.
7. They give the code in the shop, staff type it in, and the shop's machine composes and prints it.

## 5. Counting visits

- One visit per day, in Vietnamese time. Repeating the whole round on the same day (20% off) does not count again.
- A visit joins an account in two ways: the same phone number as on the ticket, or a scan of that visit's QR code.
- Scanning solves groups: every friend can scan and be counted. At most as many people as the number given when buying the ticket, so nobody can post the code online for strangers.
- Refunded tickets do not count.

## 6. The collection print

- Each visit keeps one photo. The machine takes the first photo the customer chose to print; they can change it within 30 days, while the full set still exists.
- After 4 visits: a frame with 4 places. After 8 visits: a frame with 8 places, from the first photo to today's, as the PO described. Each place shows the date.
- The frame is a layout file like the booth's frames (`BoothSheets/Layouts`) and is composed by the same code as in the booth, so prints look the same.
- The 6-digit code lives 30 days and works once. If a print fails, staff press print again; no new code is needed.
- Each milestone gives one free print. More copies cost the same as extra prints, 15k.

## 7. Tables

| Table | What it holds |
|---|---|
| `members` | member id, phone number, sign-up date |
| `consents` | what was agreed to, which version, when, and when it was withdrawn |
| `visits` | shop, session id in the shop, QR code, time of the shoot, number of people, phone number on the ticket, expiry date, whether the 10k for a year was paid |
| `photos` | which visit, where the file is, which kind, how big, kept until when |
| `visit_members` | which member has which visit, and which photo is for the collection |
| `collections` | whose, milestone 4 or 8, which frame, state (complete, code given, printed), printed in which shop |
| `collection_photos` | which photo is in which place |

Only a hash of the 6-digit code is stored. Every table carries the shop code, for a chain later.

## 8. The calls

For the app and the sign-up box on the download page, signed in:

| Call | What it does |
|---|---|
| `GET /member/me` | name, number of visits, how many to go |
| `DELETE /member/me` | delete the account and the kept photos |
| `GET /member/visits` | past visits and the photos still kept |
| `POST /member/visits/claim` | take a visit with its QR code |
| `PUT /member/visits/{id}/keep` | change the photo that is kept |
| `GET /member/collections` | the milestones and the photo in each place |
| `POST /member/collections/{id}/code` | get the 6-digit code |

For the shop, with the shop's key:

| Call | What it does |
|---|---|
| `POST /shop/visits` | report a new visit; sending it again still counts once |
| `POST /shop/collections/redeem` | exchange the 6-digit code for the frame and the photo links to print |
| `POST /shop/collections/{id}/printed` | report that it was printed |

## 9. Sign-in and privacy

- The sign-in code is sent through Zalo, about 300đ per message. Supabase allows an own sender through its "Send SMS hook" (documentation read on 25/12/2026), so sign-in itself does not have to be written. Sending through Zalo needs a verified OA account and an approved template (docx section 9.2).
- Typing a phone number in the shop **never** shows old photos. Photos open only after sign-in.
- Requests for a code and attempts to type one are limited, so nobody can burn message money or guess codes.
- When a customer withdraws consent or deletes the account, the kept photos are deleted, in the cloud and in the copy.
- Children are signed up by their parents. From which age someone may sign up alone is a question for a person who knows the law, together with keeping customer data in docx section 10.2.

## 10. What it costs

| Item | Estimate |
|---|---|
| Cloudflare Workers | 5 USD a month, chosen by the PO on 23/12, shared with the download page |
| Supabase Pro | 25 USD a month, chosen by the PO on 23/12 |
| One photo kept per visit, 5MB, 15 visits a day | about 27GB a year, under 0.5 USD a month on R2 |
| Sign-in code | about 300đ per sign-in |
| Free prints | about 3.5k each |
| Apple developer account | 99 USD a year |

## 11. Waiting for the PO

In a group, does everyone who scans count, or only the person on the ticket? Proposal: everyone who scans, up to the number of people on the ticket.

## 12. Order of work

1. The cloud part of the download page: upload photos to R2, open them with the QR code. Without it there is no visit to count.
2. The member backend and the sign-up box on the download page: taking a visit, counting visits, keeping photos.
3. The iPhone app: sign-in, old photos, the collection and its code; printing in the shop.
4. The Android app.

Step 2 must be ready before the first customer's 30 days are over, or the photos of their first visit are lost.
