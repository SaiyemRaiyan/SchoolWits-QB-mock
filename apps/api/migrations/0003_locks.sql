-- Worked solutions and videos are paid content: hidden from everyone but
-- admins until an admin shows them. One flag each, per question; showing or
-- hiding a whole paper sets the flag on all its questions.

alter table questions
  add column solution_visible boolean not null default false,
  add column video_visible    boolean not null default false;
