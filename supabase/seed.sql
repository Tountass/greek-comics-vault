-- =============================================================================
-- Greek Comics Vault — Phase 2 Seed Data (Idempotent)
-- =============================================================================

-- 1. Seed Series
insert into public.series (slug, title, publisher, description, start_year, end_year, cover_url)
values
  (
    'miky-maous',
    'Μίκυ Μάους',
    'Εκδόσεις Τερζόπουλος',
    'Η μακροβιότερη και πιο αγαπημένη ελληνική σειρά κόμικς Disney. Από το καλοκαίρι του 1966 μεγάλωσε γενιές αναγνωστών με τις κλασικές ιστορίες των Καρλ Μπαρκς, Ρομάνο Σκάρπα και Τζόρτζιο Καβατσάνο.',
    1966,
    2013,
    null
  ),
  (
    'mplek',
    'Μπλεκ',
    'Εκδόσεις Ανεμοδουράς',
    'Ο θρυλικός Ξανθός Γίγας των δασών της Βόρειας Αμερικής, μαζί με τον Καθηγητή Μυστήριο και τον νεαρό Ρόντυ, σε ασταμάτητες περιπέτειες ενάντια στους Κόκκινους Χιτώνες, πλαισιωμένος από θρυλικές βρετανικές ιστορίες όπως ο Ρόυ των Ρόβερς.',
    1969,
    1994,
    null
  ),
  (
    'zagkor',
    'Ζαγκόρ',
    'Εκδόσεις Ανεμοδουράς (Sergio Bonelli)',
    'Ο εμβληματικός ήρωας του Ντάρκγουντ από τον Σέρτζιο Μπονέλι και τον Γκαλιένο Φέρι. Συνδυάζει γουέστερν, μυστήριο, φαντασία και το αξεπέραστο χιούμορ του πιστού του συντρόφου, Τσίκο.',
    1970,
    1992,
    null
  )
on conflict (slug) do update set
  title = excluded.title,
  publisher = excluded.publisher,
  description = excluded.description,
  start_year = excluded.start_year,
  end_year = excluded.end_year;

-- 2. Seed Issues (5 per series = 15 issues)
with series_lookup as (
  select id, slug from public.series
)
insert into public.issues (series_id, issue_number, title, release_year, edition, rarity_weight, cover_url)
select s.id, v.issue_number, v.title, v.release_year, v.edition, v.rarity_weight, null
from (
  values
    -- Μίκυ Μάους
    ('miky-maous', 1, 'Η Μεγάλη Περιπέτεια του Μίκυ', 1966, 'Α'' Περίοδος • 5 ΔΡΧ', 5),
    ('miky-maous', 100, 'Επετειακό Τεύχος Εκατοντάδας', 1968, 'Α'' Περίοδος • 5 ΔΡΧ', 4),
    ('miky-maous', 500, 'Ο Θησαυρός του Θείου Σκρουτζ', 1976, 'Επετειακό 84 σελ. • 10 ΔΡΧ', 3),
    ('miky-maous', 1000, 'Χίλια Τεύχη Μαγείας', 1985, 'Χρυσό Επετειακό • 50 ΔΡΧ', 3),
    ('miky-maous', 1500, 'Το Μυστήριο της Παλιάς Βιβλιοθήκης', 1995, 'Α'' Περίοδος • 250 ΔΡΧ', 1),

    -- Μπλεκ
    ('mplek', 1, 'Ο Ξανθός Γίγας των Δασών', 1969, 'Μικρός Μπλεκ • 4 ΔΡΧ', 5),
    ('mplek', 45, 'Η Παγίδα των Κόκκινων Χιτώνων', 1970, 'Μικρός Μπλεκ • 4 ΔΡΧ', 4),
    ('mplek', 120, 'Ο Καθηγητής Μυστήριος σε Κίνδυνο', 1972, 'Μικρός Μπλεκ • 5 ΔΡΧ', 2),
    ('mplek', 310, 'Η Μάχη του Φρουρίου', 1975, 'Καλοκαιρινό Τεύχος • 10 ΔΡΧ', 2),
    ('mplek', 600, 'Ειδικό Συλλεκτικό Τεύχος #600', 1981, 'Ειδική Έκδοση • 35 ΔΡΧ', 1),

    -- Ζαγκόρ
    ('zagkor', 1, 'Το Πνεύμα με το Τσεκούρι', 1970, 'Πρώτη Ελληνική Έκδοση • 8 ΔΡΧ', 5),
    ('zagkor', 28, 'Ντάρκγουντ σε Συναγερμό', 1971, 'Κλασική Έκδοση • 8 ΔΡΧ', 4),
    ('zagkor', 84, 'Η Επιστροφή του Χέλινγκεν', 1973, 'Κλασική Έκδοση • 10 ΔΡΧ', 4),
    ('zagkor', 155, 'Ο Τσίκο και ο Χαμένος Χάρτης', 1975, 'Κλασική Έκδοση • 12 ΔΡΧ', 2),
    ('zagkor', 240, 'Μονομαχία στο Φαράγγι του Κεραυνού', 1978, 'Κλασική Έκδοση • 15 ΔΡΧ', 1)
) as v(series_slug, issue_number, title, release_year, edition, rarity_weight)
join series_lookup s on s.slug = v.series_slug
on conflict (series_id, issue_number) do update set
  title = excluded.title,
  release_year = excluded.release_year,
  edition = excluded.edition,
  rarity_weight = excluded.rarity_weight;

-- 3. Seed Chat Channels
insert into public.chat_channels (slug, name, description)
values
  (
    'geniko',
    'Γενικό',
    'Συζητήσεις για παλιά ελληνικά κόμικς, συντήρηση τευχών, θήκες αρχειοθέτησης και νέα της κοινότητας.'
  ),
  (
    'disney',
    'Disney',
    'Μίκυ Μάους, Κόμιξ, Μεγάλο Μίκυ, Κλασικά, Καρλ Μπαρκς και εκδόσεις Τερζόπουλος.'
  ),
  (
    'bonelli',
    'Bonelli',
    'Ζαγκόρ, Μίστερ Νο, Τεξ, Ντύλαν Ντογκ και οι θρυλικές ελληνικές εκδόσεις Ανεμοδουράς.'
  ),
  (
    'antallages',
    'Ανταλλαγές',
    'Διπλά τεύχη, αναζητήσεις λίστας (Wishlist) και ασφαλείς ανταλλαγές μεταξύ συλλεκτών.'
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description;
