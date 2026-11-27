// Lower the GOLD+ tier price of the primary result event without touching other tiers or events.
// Price decreases take effect immediately on Apify (no 14-day notice):
// https://docs.apify.com/actors/monetize/set-up-monetization.md
//
// Usage: APIFY_TOKEN=... node apply-pricing.mjs            (dry run, prints the diff)
//        APIFY_TOKEN=... node apply-pricing.mjs --apply    (submits the change)

const TOKEN = process.env.APIFY_TOKEN;
if (!TOKEN) throw new Error('APIFY_TOKEN is required.');

const ACTOR_ID = 'tsjhNki5YJUV5avND';
const PRIMARY_EVENT = 'apify-default-dataset-item';
const NEW_TIER_PRICES = { GOLD: 0.00199, PLATINUM: 0.00199, DIAMOND: 0.00199 };
const APPLY = process.argv.includes('--apply');

const api = async (path, options = {}) => {
    const response = await fetch(`https://api.apify.com/v2/${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${TOKEN}`, ...(options.headers || {}) },
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed: ${response.status} ${text}`);
    return JSON.parse(text);
};

const tiersOf = (entry) => Object.fromEntries(
    Object.entries(entry.pricingPerEvent.actorChargeEvents[PRIMARY_EVENT].eventTieredPricingUsd)
        .map(([tier, value]) => [tier, value.tieredEventPriceUsd]),
);

const history = (await api(`acts/${ACTOR_ID}`)).data.pricingInfos;
const current = history.at(-1);
const next = structuredClone(current);
delete next.createdAt;
delete next.startedAt;
delete next.apifyMarginPercentage;

const tiers = next.pricingPerEvent.actorChargeEvents[PRIMARY_EVENT].eventTieredPricingUsd;
for (const [tier, price] of Object.entries(NEW_TIER_PRICES)) {
    const old = tiers[tier].tieredEventPriceUsd;
    if (price > old) throw new Error(`${tier}: ${price} is an increase over ${old}; this script only lowers prices.`);
    tiers[tier].tieredEventPriceUsd = price;
}

console.log('before:', JSON.stringify(tiersOf(current)));
console.log('after: ', JSON.stringify(tiersOf(next)));

if (!APPLY) {
    console.log('dry run: nothing submitted. Re-run with --apply to submit.');
    process.exit(0);
}

await api(`actors/${ACTOR_ID}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    // Apify rejects dropping past entries (cannot-remove-pricing-info): send full history + new entry.
    body: JSON.stringify({ pricingInfos: [...history, next] }),
});

const live = (await api(`acts/${ACTOR_ID}`)).data.pricingInfos.at(-1);
console.log('live:  ', JSON.stringify(tiersOf(live)), 'startedAt', live.startedAt);
