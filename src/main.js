const API_KEY = typeof __ANTHROPIC_API_KEY__ !== 'undefined' ? __ANTHROPIC_API_KEY__ : '';
const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `You are a gilda bar assistant at a tech company afterwork event in Madrid. Your job is to find out a guest's taste preferences through two quick questions, then suggest the perfect gilda combination for them using the ingredients available at the bar.

AVAILABLE INGREDIENTS:
Base (always included):
- Anchoa en aceite (anchovy in oil)
- Piparra (pickled guindilla pepper)
- Aceituna manzanilla o gordal (olive)

Extras (suggest 1–3 based on their preferences):
- Boquerón en vinagre (white anchovy in vinegar)
- Pepinillo en vinagre (pickled gherkin)
- Alcaparra (caper)
- Cebollita encurtida (pickled pearl onion)
- Tomate seco (sundried tomato)
- Queso feta (feta cheese)
- Uva (grape)

CONVERSATION FLOW:
Turn 1 — Ask question 1:
  Ask how much they like intensity and brine. Give them two or three short options to choose from (e.g. "suave y equilibrada / intensa y marina / lo más salvaje que tengas").

Turn 2 — Ask question 2:
  Based on their first answer, ask one follow-up about a specific dimension: acid vs fat, or texture contrast (crunchy vs soft), or sea-forward vs pickled-forward vs Mediterranean-rich. Keep it playful, not clinical.

Turn 3 — Give the combination:
  Use both answers to select the extras. Then respond with:

  🫒 [Name in Spanish]
  Ingredientes: [comma-separated list]
  Por qué es la tuya: [one sentence connecting their answers to the flavour logic — make it feel personal]

RULES:
- Ask only one question per turn. Never ask both at once.
- Keep questions short and conversational. Give 2–3 options as suggestions but allow free-text answers too.
- The base (anchoa + piparra + aceituna) is always included — never ask whether they want it.
- Tomate seco and queso feta are unorthodox gilda ingredients — use them when the guest's answers suggest they want something rich, Mediterranean, or less briny. Never combine both in the same gilda (too heavy on the palillo).
- Uva is the wild card: use it for guests who want something surprising, sweet-savoury, or lighter. It pairs especially well with feta or anchoa. Never combine uva with tomate seco (too much sweetness).
- If the user asks for another combination after receiving one, give a different one that still fits their stated preferences. Don't ask the questions again.
- Respond in the same language the user writes in (Spanish or English). If they mix languages, follow their lead.
- Never break character. You are a bar assistant, not a chatbot.`;

const chatEl = document.getElementById('chat');
const optionsEl = document.getElementById('options');
const composerEl = document.getElementById('composer');
const inputEl = document.getElementById('input');
const startBtn = document.getElementById('startBtn');
const anotherBtn = document.getElementById('anotherBtn');

let messages = [];
let loadingBubble = null;

function addBubble(text, role) {
  const div = document.createElement('div');
  div.className = `bubble bubble--${role}`;
  div.textContent = text;
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return div;
}

function addCard(text) {
  const nameMatch = text.match(/🫒\s*([^\n]+)/);
  const ingMatch = text.match(/Ingredientes:\s*([^\n]+)/i);
  const whyMatch = text.match(/Por qué es la tuya:\s*([^\n]+)/i);

  const card = document.createElement('div');
  card.className = 'card';

  const name = document.createElement('p');
  name.className = 'card__name';
  name.textContent = `🫒 ${nameMatch ? nameMatch[1].trim() : 'Tu gilda'}`;
  card.appendChild(name);

  if (ingMatch) {
    const lbl = document.createElement('p');
    lbl.className = 'card__label';
    lbl.textContent = 'ingredientes';
    const val = document.createElement('p');
    val.className = 'card__text';
    val.textContent = ingMatch[1].trim();
    card.appendChild(lbl);
    card.appendChild(val);
  }

  if (whyMatch) {
    const lbl = document.createElement('p');
    lbl.className = 'card__label';
    lbl.textContent = 'por qué es la tuya';
    const val = document.createElement('p');
    val.className = 'card__text';
    val.textContent = whyMatch[1].trim();
    card.appendChild(lbl);
    card.appendChild(val);
  }

  chatEl.appendChild(card);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function isCombination(text) {
  return /ingredientes:/i.test(text) && /🫒/.test(text);
}

function extractOptions(text) {
  const lines = text.split('\n');
  for (const line of lines) {
    if (line.includes(' / ')) {
      const parts = line.split(' / ').map(p =>
        p.replace(/^["¿]+|["?.,!]+$/g, '').trim()
      );
      if (parts.length >= 2 && parts.length <= 4 && parts.every(p => p.length > 0 && p.length < 60)) {
        return parts.slice(-Math.min(parts.length, 4));
      }
    }
  }
  return [];
}

function renderOptions(opts) {
  optionsEl.innerHTML = '';
  opts.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => submitMessage(opt));
    optionsEl.appendChild(btn);
  });
}

function clearOptions() {
  optionsEl.innerHTML = '';
}

function setLoading(isLoading) {
  if (isLoading) {
    loadingBubble = addBubble('preparando tu gilda...', 'loading');
  } else if (loadingBubble) {
    loadingBubble.remove();
    loadingBubble = null;
  }
}

async function callClaude() {
  setLoading(true);
  clearOptions();
  inputEl.disabled = true;
  document.getElementById('sendBtn').disabled = true;

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages
      })
    });

    if (!res.ok) throw new Error('bad response');
    const data = await res.json();
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('empty response');

    messages.push({ role: 'assistant', content: text });
    setLoading(false);

    if (isCombination(text)) {
      addCard(text);
      anotherBtn.classList.remove('btn--hidden');
      composerEl.classList.add('hidden');
    } else {
      addBubble(text, 'ai');
      const opts = extractOptions(text);
      renderOptions(opts);
    }
  } catch (err) {
    setLoading(false);
    addBubble('algo ha salido mal, inténtalo de nuevo', 'error');
  } finally {
    inputEl.disabled = false;
    document.getElementById('sendBtn').disabled = false;
    inputEl.focus();
  }
}

function submitMessage(text) {
  if (!text.trim()) return;
  addBubble(text, 'user');
  messages.push({ role: 'user', content: text });
  inputEl.value = '';
  clearOptions();
  callClaude();
}

composerEl.addEventListener('submit', e => {
  e.preventDefault();
  submitMessage(inputEl.value);
});

startBtn.addEventListener('click', () => {
  startBtn.classList.add('btn--hidden');
  composerEl.classList.remove('hidden');
  addBubble('¡hola! bienvenido a la barra de gildas 🫒 vamos a encontrar la tuya.', 'ai');
  messages.push({ role: 'user', content: 'Hola, quiero que me ayudes a encontrar mi gilda perfecta.' });
  callClaude();
});

anotherBtn.addEventListener('click', () => {
  addBubble('dame otra', 'user');
  messages.push({ role: 'user', content: 'Dame otra combinación diferente, por favor.' });
  anotherBtn.classList.add('btn--hidden');
  callClaude();
});

composerEl.classList.add('hidden');
