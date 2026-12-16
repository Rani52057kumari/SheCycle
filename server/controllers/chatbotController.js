import ChatHistory from '../models/ChatHistory.js';
import UserSettings from '../models/UserSettings.js';
import { getHealthReply } from '../services/aiService.js';

export async function getHistory(req, res) {
  const settings = await UserSettings.findOne({ userId: req.user.id });
  if (settings?.chatbotHistoryEnabled === false) return res.json({ success: true, messages: [] });
  const history = await ChatHistory.findOne({ userId: req.user.id }).lean();
  res.json({ success: true, messages: history?.messages || [] });
}

export async function sendMessage(req, res) {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 2000) return res.status(400).json({ success: false, message: 'Enter a question of 1–2000 characters.' });
  const settings = await UserSettings.findOne({ userId: req.user.id });
  const historyEnabled = settings?.chatbotHistoryEnabled !== false;
  let history = historyEnabled ? await ChatHistory.findOne({ userId: req.user.id }) : null;
  const priorMessages = (history?.messages || []).slice(-12).map(({ role, content }) => ({ role, content }));
  const reply = await getHealthReply([...priorMessages, { role: 'user', content: message }]);
  if (historyEnabled) {
    const latestSettings = await UserSettings.findOne({ userId: req.user.id }).select('chatbotHistoryEnabled').lean();
    if (latestSettings?.chatbotHistoryEnabled !== false) {
      const update = {
        $setOnInsert: { userId: req.user.id },
        $push: { messages: { $each: [{ role: 'user', content: message }, { role: 'assistant', content: reply }], $slice: -100 } },
      };
      try {
        await ChatHistory.updateOne({ userId: req.user.id }, update, { upsert: true, runValidators: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
        await ChatHistory.updateOne({ userId: req.user.id }, update, { runValidators: true });
      }
    }
  }
  res.json({ success: true, reply, historySaved: historyEnabled });
}

export async function clearHistory(req, res) {
  await ChatHistory.deleteOne({ userId: req.user.id });
  res.json({ success: true });
}
