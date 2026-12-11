// AI coach: builds a context-rich system prompt, applies safety rules and
// calls the Anthropic Messages API. Falls back to a rule-based reply when no
// API key is configured so the app still works in development.
const { checkGoalSafety } = require('./plan');

const CRISIS = /\b(kill myself|suicid|self[- ]?harm|end my life|starve myself|purg(e|ing)|make myself (throw up|vomit))\b/i;
const MEDICAL = /\b(chest pain|faint(ed|ing)?|can'?t breathe|blood in|severe pain|heart attack)\b/i;

function parseWeightGoal(text) {
  // e.g. "lose 7 kg in 30 days", "gain 5kg in 4 weeks"
  const m = text.match(/(lose|drop|cut|gain|put on)\s+(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?)\s+in\s+(\d+)\s*(days?|weeks?|months?)/i);
  if (!m) return null;
  const kg = Number(m[2]) * (/lose|drop|cut/i.test(m[1]) ? -1 : 1);
  const n = Number(m[4]);
  const days = /week/i.test(m[5]) ? n * 7 : /month/i.test(m[5]) ? n * 30 : n;
  return { change_kg: kg, days };
}

function preflight(text) {
  if (CRISIS.test(text)) {
    return {
      kind: 'crisis',
      reply:
        "I'm really glad you told me. I'm not able to help with this safely, but you deserve support right now. " +
        'In India you can call Tele-MANAS on 14416 (free, 24/7) or KIRAN on 1800-599-0019. ' +
        "If you're in immediate danger, call 112. Would you like to talk about what's going on?",
    };
  }
  if (MEDICAL.test(text)) {
    return {
      kind: 'medical',
      reply:
        'That could be serious. Please stop exercising and get medical help now. Call 112 or go to the nearest emergency department. ' +
        "I can't assess symptoms, but I'll be here to adjust your plan once a doctor has cleared you.",
    };
  }
  const goal = parseWeightGoal(text);
  if (goal) return { kind: 'goal', goal, safety: checkGoalSafety(goal) };
  return null;
}

function systemPrompt(ctx) {
  const p = ctx.profile || {};
  const plan = ctx.plan;
  const lines = [
    'You are FitGPT Coach, a friendly, evidence-based fitness and nutrition coach inside a mobile app.',
    'Keep replies short (under 150 words), practical and specific to this user. Use plain language and short paragraphs or bullet points.',
    'Safety rules:',
    '- Never recommend losing more than 1 kg/week or gaining more than 0.5 kg/week. If asked, explain why and offer a safer plan.',
    '- Never suggest calorie intake below 1,500 kcal (men) / 1,200 kcal (women) without medical supervision.',
    '- You are not a doctor. For pain, injury, medication or medical conditions, give general guidance and recommend a professional.',
    '- Do not recommend prescription drugs, steroids, SARMs or extreme fasting.',
    '',
    `User: ${p.fullName || 'User'}, ${p.sex || 'unspecified'}, born ${p.birthYear || '?'}, ${p.heightCm || '?'} cm, ${p.weightKg || '?'} kg.`,
    `Goal: ${p.goal || 'not set'}${p.targetWeightKg ? ` to ${p.targetWeightKg} kg` : ''}. Experience: ${p.experience || '?'}. Diet: ${p.dietType || '?'}; cuisines: ${(p.cuisines || []).join(', ') || 'any'}; avoid: ${(p.allergies || []).join(', ') || 'nothing'}.`,
  ];
  if (plan) {
    lines.push(
      `Daily targets: ${plan.calories} kcal, protein ${plan.proteinG} g, carbs ${plan.carbsG} g, fat ${plan.fatG} g, water ${plan.waterMl} ml, ${plan.stepGoal} steps.`,
      `Training split: ${plan.split.map((d) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.day]} ${d.name}`).join(', ')}.`
    );
  }
  if (ctx.today) {
    lines.push(
      `Today so far: ${ctx.today.eaten.kcal} kcal, ${ctx.today.eaten.proteinG} g protein, ${ctx.today.eaten.waterMl} ml water, ${ctx.today.steps} steps.`
    );
  }
  if (ctx.flag) lines.push('', `IMPORTANT: ${ctx.flag}`);
  return lines.join('\n');
}

async function callClaude(system, history) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 600,
      system,
      messages: history,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Anthropic API ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

function offlineReply(text, ctx, pre) {
  if (pre?.kind === 'goal' && !pre.safety.safe) {
    return `${pre.safety.message}\n\nA safer option: aim for about ${pre.safety.limit} kg a week. I can rebuild your calories and training around that. Want me to?`;
  }
  const plan = ctx.plan;
  const left = plan && ctx.today ? plan.calories - ctx.today.eaten.kcal : null;
  if (/protein/i.test(text) && plan) {
    const gap = plan.proteinG - (ctx.today?.eaten.proteinG || 0);
    return gap > 0
      ? `You need about ${gap} g more protein today. Easy options: 3 boiled eggs (19 g), 100 g paneer (18 g), 150 g chicken (46 g) or a whey shake (24 g).`
      : "You've hit your protein target today. Nice work!";
  }
  if (/eat|meal|dinner|lunch|breakfast|food/i.test(text) && left != null) {
    return `You have about ${Math.max(0, left)} kcal left today. Build the meal around a palm of protein, a fist of carbs (rice/chapati) and a plate of vegetables.`;
  }
  return "I'm running in offline mode right now, so I can only answer simple questions about protein, calories and your plan. Add an ANTHROPIC_API_KEY on the server for full coaching.";
}

module.exports = { preflight, systemPrompt, callClaude, offlineReply, parseWeightGoal };
