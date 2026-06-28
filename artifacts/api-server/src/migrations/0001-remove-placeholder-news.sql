-- One-time cleanup: remove the 7 fabricated news articles inserted by the
-- original seed file. These rows have a null source_id (real synced articles
-- always carry a source_id) and were authored by placeholder bylines.
-- Safe to run more than once — WHERE clause is scoped to known fake authors.

DELETE FROM news
WHERE author IN (
  'Hempstead Communications Office',
  'J. Alvarez',
  'Hempstead UFSD',
  'M. Okonkwo',
  'Hempstead DPW',
  'Sports & Schools Desk',
  'Community Submission'
)
AND source_id IS NULL;
