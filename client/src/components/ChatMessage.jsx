export default function ChatMessage({ role, content, createdAt }) {
  const isAssistant = role === 'assistant';
  return <article className={`chat-message ${isAssistant ? 'message-assistant' : 'message-user'}`}><span className="chat-avatar">{isAssistant ? 'S' : 'You'}</span><div className="chat-bubble"><p>{content}</p>{createdAt && <time>{new Date(createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>}</div></article>;
}
