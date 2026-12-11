// Structured AI tasks: meal photo analysis and recipe generation.
// Both ask Claude for strict JSON and validate it before returning.
const { z } = require('zod');
const { HttpError } = require('./http');
const { extractJson } = require('./json');

const enabled = () => !!process.env.ANTHROPIC_API_KEY;

async function claude({ system, content, maxTokens = 1200 }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }),
  });
  if (!res.ok) throw new HttpError(502, 'AI service is unavailable right now, please try again');
  const data = await res.json();
  return data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

const itemSchema = z.object({
  name: z.string().min(1).max(80),
  portion: z.string().max(60),
  grams: z.number().min(0).max(2000),
  kcal: z.number().min(0).max(3000),
  proteinG: z.number().min(0).max(300),
  carbsG: z.number().min(0).max(500),
  fatG: z.number().min(0).max(300),
  confidence: z.number().min(0).max(1),
});
const scanSchema = z.object({ isFood: z.boolean(), items: z.array(itemSchema).max(12), note: z.string().max(300).optional() });

async function scanMeal({ imageBase64, mediaType }) {
  if (!enabled()) throw new HttpError(503, 'Meal scan needs the AI service. Add ANTHROPIC_API_KEY on the server, or search foods instead.');
  const text = await claude({
    system:
      'You are a nutrition analyst for an Indian fitness app. Identify each distinct food in the photo, estimate the portion in grams ' +
      'and its calories and macros using standard Indian food composition values. Be realistic about home-cooked oil. ' +
      'Reply with ONLY a JSON object: {"isFood": boolean, "items": [{"name","portion","grams","kcal","proteinG","carbsG","fatG","confidence"}], "note"}. ' +
      'confidence is 0-1. If the photo is not food, return {"isFood": false, "items": [], "note": "..."}',
    content: [
      { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
      { type: 'text', text: 'Analyse this meal.' },
    ],
  });
  const parsed = scanSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new HttpError(502, 'AI returned an unexpected answer, please try again');
  const r = parsed.data;
  r.items = r.items.map((i) => ({ ...i, kcal: Math.round(i.kcal), proteinG: Math.round(i.proteinG), carbsG: Math.round(i.carbsG), fatG: Math.round(i.fatG) }));
  return r;
}

const recipeSchema = z.object({
  recipes: z.array(z.object({
    title: z.string().max(80),
    minutes: z.number().int().min(1).max(240),
    servings: z.number().int().min(1).max(8),
    kcal: z.number().min(0).max(3000),
    proteinG: z.number().min(0).max(300),
    carbsG: z.number().min(0).max(500),
    fatG: z.number().min(0).max(300),
    ingredients: z.array(z.string().max(80)).max(20),
    steps: z.array(z.string().max(300)).max(12),
  })).min(1).max(3),
});

const FALLBACK_RECIPES = [
  { title: 'Egg bhurji with chapati', minutes: 15, servings: 1, kcal: 520, proteinG: 30, carbsG: 40, fatG: 26,
    ingredients: ['4 eggs', '1 onion, chopped', '1 tomato, chopped', '1 green chilli', '1 tsp oil', '2 chapatis', 'Turmeric, salt, coriander'],
    steps: ['Heat oil, sauté onion and chilli until soft.', 'Add tomato, turmeric and salt; cook 2 minutes.', 'Add beaten eggs and scramble until just set.', 'Finish with coriander; serve with chapatis.'] },
  { title: 'Paneer tikka bowl', minutes: 20, servings: 1, kcal: 610, proteinG: 34, carbsG: 55, fatG: 27,
    ingredients: ['150 g paneer, cubed', '3 tbsp curd', '1 tsp tikka masala', '1 capsicum', '1 cup cooked rice', 'Lemon, salt'],
    steps: ['Mix curd, masala and salt; coat paneer and capsicum.', 'Pan-roast on high heat 6–8 minutes, turning.', 'Serve over rice with lemon.'] },
];

async function recipes({ ingredients, maxMinutes, kcalBudget, proteinGap, diet, cuisines, allergies }) {
  if (!enabled()) return { recipes: FALLBACK_RECIPES, offline: true };
  const text = await claude({
    system:
      'You are a chef for an Indian fitness app. Suggest up to 3 simple home recipes. Use mainly the ingredients given plus common pantry staples. ' +
      `Each recipe must fit the user: diet ${diet}; avoid ${allergies.join(', ') || 'nothing'}; preferred cuisines ${cuisines.join(', ') || 'any'}; ` +
      `ready in ${maxMinutes} minutes or less; about ${kcalBudget} kcal per serving; prioritise protein (user still needs ${proteinGap} g today). ` +
      'Reply with ONLY JSON: {"recipes":[{"title","minutes","servings","kcal","proteinG","carbsG","fatG","ingredients":[...],"steps":[...]}]}. Macros are per serving.',
    content: `Ingredients I have: ${ingredients.join(', ')}`,
    maxTokens: 1800,
  });
  const parsed = recipeSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new HttpError(502, 'AI returned an unexpected answer, please try again');
  return parsed.data;
}

module.exports = { scanMeal, recipes, extractJson, enabled };
