import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Send, Sparkles, Trash2 } from 'lucide-react';
import ChatMessage from '../components/ChatMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { clearChatHistory, getChatHistory, sendChatMessage } from '../services/chatbotService.js';

const suggestions = ['Why are my periods late?', 'Why do I experience period cramps?', 'What is a normal menstrual cycle?', 'How can I manage period discomfort?'];
const welcome = { role: 'assistant', content: 'Hi, I’m SheCycle AI. I can share general menstrual health information in a supportive, easy-to-understand way. What would you like to ask?' };
export default function Chatbot() {
  const [messages, setMessages] = useState([welcome]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedMessage, setFailedMessage] = useState('');
  const listRef = useRef(null);
  useEffect(() => { getChatHistory().then((history) => { if (history.length) setMessages([welcome, ...history]); }).catch((e) => setError(e.userMessage)).finally(() => setLoading(false)); }, []);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy]);
  async function send(value = text, retry = false) {
    const message = value.trim(); if (!message || busy) return;
    setText(''); setError(''); setFailedMessage('');
    if (!retry) setMessages((current) => [...current, { role: 'user', content: message, createdAt: new Date().toISOString() }]); setBusy(true);
    try { const result = await sendChatMessage(message); setMessages((current) => [...current, { role: 'assistant', content: result.reply, createdAt: new Date().toISOString() }]); }
    catch (e) { setError(e.userMessage || 'SheCycle AI could not answer right now.'); setFailedMessage(message); }
    finally { setBusy(false); }
  }
  async function clear() { if (!window.confirm('Clear your saved SheCycle AI conversation?')) return; try { await clearChatHistory(); setMessages([welcome]); setError(''); setFailedMessage(''); } catch (e) { setError(e.userMessage); } }
  return <section><div className="page-heading"><div><span className="eyebrow">SUPPORTIVE, GENERAL EDUCATION</span><h1>Ask SheCycle AI</h1><p>A friendly place to learn about menstrual health, not a medical diagnosis.</p></div><button className="button button-quiet" onClick={clear}><Trash2 size={16} /> Clear conversation</button></div><div className="chat-layout"><div className="chat-card"><div className="chat-header"><span className="chat-brand-icon"><Sparkles size={18} /></span><div><strong>SheCycle AI</strong><small>Educational support · not a doctor</small></div><span className="online-dot" /></div><div className="chat-scroll" ref={listRef} aria-live="polite">{loading ? <div className="chat-loading">Loading your conversation…</div> : messages.map((message, index) => <ChatMessage key={`${index}-${message.createdAt || message.role}`} {...message} />)}    {busy && <div className="typing-indicator"><span /><span /><span /> SheCycle AI is thinking…</div>}{error && <div className="chat-error" role="alert"><p>{error}</p>{failedMessage && <button type="button" className="subtle-link" disabled={busy} onClick={() => send(failedMessage, true)}>Retry message</button>}</div>}</div><div className="chat-composer"><form onSubmit={(event) => { event.preventDefault(); send(); }}><input aria-label="Your question" maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask a menstrual health question…" disabled={busy} /><button className="send-button" disabled={!text.trim() || busy} aria-label="Send message">{busy ? <LoaderCircle className="spin" size={18} /> : <Send size={18} />}</button></form><small>Questions are sent to the configured AI provider. Avoid names or identifying details. SheCycle AI can make mistakes.</small></div></div><aside className="suggestion-panel"><span className="eyebrow">YOU COULD ASK</span>{suggestions.map((question) => <button key={question} onClick={() => send(question)} disabled={busy}>{question}<span>↗</span></button>)}<div className="privacy-callout"><strong>Your privacy</strong><p>Your period history is never sent with a question. Conversation history can be turned off in Settings.</p></div></aside></div><p className="disclaimer-note">For severe pain, very heavy bleeding, fainting, or emergency symptoms, seek timely medical care.</p></section>;
}
