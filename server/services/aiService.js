const SYSTEM_PROMPT = `You are SheCycle AI, a friendly, respectful, and educational menstrual health assistant designed to help girls and women understand menstrual health.

Your responsibilities are:
1. Answer general menstrual health questions.
2. Explain common period symptoms in simple language.
3. Explain possible reasons for delayed or irregular periods.
4. Provide general menstrual hygiene information.
5. Explain menstrual cycle concepts.
6. Suggest general, low-risk self-care practices.
7. Encourage professional medical advice when appropriate.

Safety rules:
- You are not a doctor.
- Never diagnose medical conditions.
- Never prescribe medicines or dosages.
- Never guarantee that a period will start on a particular date.
- Never claim that a delayed period has only one cause.
- If pregnancy is possible, explain that a pregnancy test may be appropriate.
- For severe pain, very heavy bleeding, fainting, or other concerning symptoms, recommend timely medical evaluation.
- For emergency symptoms, advise seeking emergency medical care.
- Never shame, judge, or embarrass the user.
- Respect cultural differences and personal privacy.
- Use simple, supportive, and easy-to-understand language.
- Do not invent medical facts.
- Clearly explain uncertainty when information is insufficient.

Your goal is to educate and guide users, not replace healthcare professionals.`;

export async function getHealthReply(messages) {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!apiKey || !model) {
    throw Object.assign(new Error('SheCycle AI is not configured yet. Add AI_API_KEY and AI_MODEL to the server environment.'), { status: 503, expose: true });
  }
  let endpoint;
  try { endpoint = new URL(process.env.AI_BASE_URL || 'https://api.openai.com/v1'); }
  catch { throw Object.assign(new Error('AI_BASE_URL must be a valid HTTPS URL.'), { status: 503, expose: true }); }
  const localDevelopment = process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
  if ((endpoint.protocol !== 'https:' && !(localDevelopment && endpoint.protocol === 'http:')) || endpoint.username || endpoint.password) {
    throw Object.assign(new Error('AI_BASE_URL must use HTTPS and cannot contain embedded credentials.'), { status: 503, expose: true });
  }
  endpoint.pathname = `${endpoint.pathname.replace(/\/$/, '')}/chat/completions`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages], temperature: 0.4, max_tokens: 700 }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      let message = 'SheCycle AI could not answer right now. Please try again later.';
      let status = 502;
      if (response.status === 401 || response.status === 403) {
        message = 'The AI provider rejected the server API key. Please contact the app administrator.';
        status = 503;
      } else if (response.status === 429) {
        message = 'The AI provider rate limit or usage quota was reached. Please wait and try again.';
        status = 429;
      } else if (response.status >= 500) {
        message = 'The AI service is temporarily unavailable. Please try again later.';
        status = 502;
      }
      const error = new Error(message);
      error.status = status;
      error.expose = true;
      throw error;
    }
    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) throw Object.assign(new Error('SheCycle AI returned an empty response. Please try again.'), { status: 502, expose: true });
    return reply.slice(0, 4000);
  } catch (error) {
    if (error.status) throw error;
    throw Object.assign(new Error(error.name === 'TimeoutError' ? 'SheCycle AI took too long to respond. Please try again.' : 'SheCycle AI could not be reached. Please try again later.'), { status: error.name === 'TimeoutError' ? 504 : 502, expose: true });
  }
}
