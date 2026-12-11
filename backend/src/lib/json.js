// Pull the first JSON object out of an AI reply, tolerating ```json fences.
function extractJson(text) {
  const fail = () => Object.assign(new Error('AI returned an unreadable answer, please try again'), { status: 502 });
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw fail();
  try { return JSON.parse(text.slice(start, end + 1)); } catch { throw fail(); }
}
module.exports = { extractJson };
