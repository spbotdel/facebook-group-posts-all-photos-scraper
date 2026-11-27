// Apply SEO Store fields to the group Actor. Dry-run by default: prints before/after, no write.
// Usage: node apply-store-listing.mjs [--apply]
// Only seoTitle, seoDescription and categories are sent. Visibility and pricing are never touched.
const TOKEN = process.env.APIFY_TOKEN;
if (!TOKEN) throw new Error('APIFY_TOKEN is required.');
const APPLY = process.argv.includes('--apply');
const ACTOR_ID = 'tsjhNki5YJUV5avND';

const display = {
  seoTitle: 'Facebook Group Posts Scraper with All Photos',
  seoDescription:
    'Scrape public Facebook groups without login. Get every recoverable photo URL, including hidden +N photos, in the same row as each post.',
  categories: ['SOCIAL_MEDIA', 'MCP_SERVERS', 'AUTOMATION'],
};

if (display.seoTitle.length > 60) throw new Error('seoTitle exceeds 60 chars');
if (display.seoDescription.length > 155) throw new Error('seoDescription exceeds 155 chars');

const pick = (a) => ({
  title: a.title,
  seoTitle: a.seoTitle,
  seoDescription: a.seoDescription,
  categories: a.categories,
  isPublic: a.isPublic,
});

const api = (path, init = {}) =>
  fetch(`https://api.apify.com/v2/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
  });

const readActor = async () => {
  const response = await api(`acts/${ACTOR_ID}`);
  const body = await response.json();
  if (!response.ok) throw new Error(`GET failed: ${response.status}`);
  return body.data;
};

const before = await readActor();
console.log('before:', JSON.stringify(pick(before), null, 2));
console.log('proposed:', JSON.stringify(display, null, 2));
console.log(`seoTitle ${display.seoTitle.length}/60, seoDescription ${display.seoDescription.length}/155`);

if (!APPLY) {
  console.log('Dry run. Re-run with --apply to PUT.');
  process.exit(0);
}

const response = await api(`acts/${ACTOR_ID}`, { method: 'PUT', body: JSON.stringify(display) });
console.log('PUT', response.status);
if (!response.ok) throw new Error(`PUT failed: ${response.status}`);

const after = await readActor();
const actual = pick(after);
console.log('after:', JSON.stringify(actual, null, 2));
const mismatches = Object.entries(display).filter(([key, value]) =>
  Array.isArray(value) ? JSON.stringify(actual[key]) !== JSON.stringify(value) : actual[key] !== value);
if (mismatches.length) throw new Error(`Store listing did not persist: ${JSON.stringify(mismatches)}`);
if (after.isPublic !== before.isPublic) throw new Error('Publication state changed unexpectedly');
