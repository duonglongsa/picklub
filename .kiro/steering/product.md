# Product Overview

KTUD Pickleball is a club management web app for a Vietnamese pickleball club. It tracks member ELO ratings, match results, leaderboards, and club finances.

## Core Features

- **Authentication**: Email/password sign-up and login via Supabase Auth. Roles: MEMBER and ADMIN.
- **ELO Rating System**: Automatic ELO calculation on match recording. Default starting ELO is 1200. Five tiers: Bronze, Silver, Gold, Platinum, Diamond.
- **Match Recording**: Singles (1v1) and Doubles (2v2). Records scores, determines winner, and updates ELO for all participants in a single transaction.
- **Leaderboard**: Club-wide ranking by ELO with win/loss stats and current streak tracking.
- **Dashboard**: Personal stats overview — current ELO, club rank, win rate, streak, ELO sparkline chart, recent matches, and notifications.
- **Match History**: Browsable history of past matches with filtering.
- **Club Finances**: Income/expense tracking with summaries. Admin-only write access; all members can view.
- **Profile**: View personal stats and match history.

## Locale

The UI is in **Vietnamese**. Currency is VND (Vietnamese Dong). Date format is dd/MM/yyyy. Error messages are localized to Vietnamese.
