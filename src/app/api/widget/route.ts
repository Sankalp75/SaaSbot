import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get('projectId');
  
  if (!projectId) {
    return new NextResponse('Missing projectId', { status: 400 });
  }

  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId) as { id: string } | undefined;
  
  if (!project) {
    return new NextResponse('Project not found', { status: 404 });
  }

  const widgetScript = `
(function() {
  const PROJECT_ID = '${projectId}';
  const API_URL = '${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api';
  
  const container = document.createElement('div');
  container.id = 'chatbot-widget';
  container.innerHTML = \`
    <style>
      #chatbot-widget {
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 9999;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      #chatbot-bubble {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: #3b82f6;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        transition: transform 0.2s;
      }
      #chatbot-bubble:hover {
        transform: scale(1.1);
      }
      #chatbot-bubble svg {
        width: 28px;
        height: 28px;
        fill: white;
      }
      #chatbot-window {
        display: none;
        position: absolute;
        bottom: 70px;
        right: 0;
        width: 350px;
        height: 500px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.15);
        overflow: hidden;
        flex-direction: column;
      }
      #chatbot-window.open {
        display: flex;
      }
      #chatbot-header {
        background: #3b82f6;
        color: white;
        padding: 16px;
        font-weight: 600;
        font-size: 14px;
      }
      #chatbot-messages {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .chatbot-message {
        max-width: 80%;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 14px;
        line-height: 1.4;
      }
      .chatbot-message.user {
        background: #3b82f6;
        color: white;
        align-self: flex-end;
        border-bottom-right-radius: 4px;
      }
      .chatbot-message.bot {
        background: #f3f4f6;
        color: #1f2937;
        align-self: flex-start;
        border-bottom-left-radius: 4px;
      }
      #chatbot-input-container {
        padding: 12px;
        border-top: 1px solid #e5e7eb;
        display: flex;
        gap: 8px;
      }
      #chatbot-input {
        flex: 1;
        border: 1px solid #d1d5db;
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 14px;
        outline: none;
      }
      #chatbot-input:focus {
        border-color: #3b82f6;
      }
      #chatbot-send {
        background: #3b82f6;
        color: white;
        border: none;
        border-radius: 8px;
        padding: 10px 16px;
        cursor: pointer;
        font-size: 14px;
      }
      #chatbot-send:hover {
        background: #2563eb;
      }
    </style>
    <div id="chatbot-bubble">
      <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
    </div>
    <div id="chatbot-window">
      <div id="chatbot-header">Chat Support</div>
      <div id="chatbot-messages"></div>
      <div id="chatbot-input-container">
        <input type="text" id="chatbot-input" placeholder="Type a message..." />
        <button id="chatbot-send">Send</button>
      </div>
    </div>
  \`;
  document.body.appendChild(container);

  const bubble = document.getElementById('chatbot-bubble');
  const window_ = document.getElementById('chatbot-window');
  const messages = document.getElementById('chatbot-messages');
  const input = document.getElementById('chatbot-input');
  const sendBtn = document.getElementById('chatbot-send');

  let sessionId = Math.random().toString(36).substring(7);

  bubble.addEventListener('click', () => {
    window_.classList.toggle('open');
  });

  async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    addMessage(text, 'user');
    input.value = '';

    try {
      const res = await fetch(API_URL + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: PROJECT_ID,
          sessionId: sessionId,
          message: text
        })
      });
      const data = await res.json();
      addMessage(data.reply, 'bot');
    } catch (err) {
      addMessage('Sorry, something went wrong.', 'bot');
    }
  }

  function addMessage(text, type) {
    const div = document.createElement('div');
    div.className = 'chatbot-message ' + type;
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }

  sendBtn.addEventListener('click', sendMessage);
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
})();
`;

  return new NextResponse(widgetScript, {
    headers: {
      'Content-Type': 'application/javascript',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
