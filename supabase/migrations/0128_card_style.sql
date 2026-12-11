-- Card v2: every user picks how their card looks (Trading card, Taste
-- Passport, Wrapped poster) on top of the existing color theme, and whether
-- shared images (story, post) show their DNA percentages.
alter table public.cards
  add column if not exists style text not null default 'trading'
    check (style in ('trading', 'passport', 'poster')),
  add column if not exists share_dna boolean not null default true;
