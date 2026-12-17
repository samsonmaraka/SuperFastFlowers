import assert from 'node:assert/strict';
import { matchesSearch, parseSearch, sortBySearchRelevance, stemWord } from '../lib/product-search';

const christmasHamper = {
  name: 'Festive Treats Hamper',
  description: 'A hamper of biscuits, wine and sweets.',
  categories: ['christmas', 'gift-baskets-and-food']
};
const redRoses = {
  name: 'Midnight Red Rose Bouquet',
  description: 'Twelve red roses wrapped in black paper.',
  categories: ['flowers', 'valentines-day']
};
const sunflowers = {
  name: 'Sunshine Sunflower Bunch',
  description: 'Bright sunflowers to lift the mood.',
  categories: ['flowers']
};
const cupcakes = {
  name: 'Sweet Love Cupcake Assortment',
  description: 'Six cupcakes in a gift box.',
  categories: ['cakes-and-cupcakes', 'birthday'],
  tags: ['cupcakes']
};
const all = [christmasHamper, redRoses, sunflowers, cupcakes];
const search = (q: string) => all.filter((p) => matchesSearch(p, q)).map((p) => p.name);

// ------------------------------------------------------------ stemming
assert.equal(stemWord('flowers'), 'flower');
assert.equal(stemWord('christmas'), 'christmas');
assert.equal(stemWord('boxes'), 'box');
assert.equal(stemWord('berries'), 'berry');
assert.equal(stemWord('roses'), 'rose');

// ------------------------------------------------------------ parsing
assert.deepEqual(parseSearch('Christmas gifts').map((t) => t.word), ['christmas'], 'generic "gifts" is dropped when a specific word exists');
assert.deepEqual(parseSearch('gifts').map((t) => t.word), ['gift'], 'generic word is kept when it is all there is');
assert.deepEqual(parseSearch('  the  ').map((t) => t.word), []);

// ------------------------------------------------------------ examples from the search report
assert.deepEqual(search('Christmas gifts'), ['Festive Treats Hamper']);
assert.ok(search('date flowers').includes('Midnight Red Rose Bouquet'));
assert.ok(search('date flowers').includes('Sunshine Sunflower Bunch'), 'any flowers product matches');
assert.deepEqual(sortBySearchRelevance(all, 'date flowers').slice(0, 1).map((p) => p.name), ['Midnight Red Rose Bouquet'], 'romantic flowers lead for "date flowers"');

// ------------------------------------------------------------ any one word is enough
assert.deepEqual(search('watch cupcakes'), ['Sweet Love Cupcake Assortment']);
assert.deepEqual(search('xmas'), ['Festive Treats Hamper']);
assert.deepEqual(search('cake'), ['Sweet Love Cupcake Assortment']);
assert.ok(search('Flowers').includes('Midnight Red Rose Bouquet'));
assert.ok(search('Flowers').includes('Sunshine Sunflower Bunch'));
assert.deepEqual(search('watch'), [], 'nothing relevant still returns nothing');

// ------------------------------------------------------------ ranking
const ranked = sortBySearchRelevance([sunflowers, cupcakes, redRoses], 'red roses');
assert.equal(ranked[0].name, 'Midnight Red Rose Bouquet', 'name matches first');

console.log('product-search tests passed');
