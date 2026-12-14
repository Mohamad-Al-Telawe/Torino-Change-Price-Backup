const fs = require('node:fs/promises');

// The token and company destinations live outside the web root and Git checkout.
async function readConfig() {
  const file = process.env.TELEGRAM_CONFIG_PATH || '/etc/changeprice/telegram.json';
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function sendMessage(company, text) {
  try {
    const { token, destinations } = await readConfig();
    const target = destinations?.[company];
    if (!token || !target?.chat_id) return false;

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: target.chat_id,
        message_thread_id: target.message_thread_id,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    return response.ok && data.ok === true;
  } catch {
    // Network exceptions may contain the bot URL. Never return or log it.
    return false;
  }
}


function priceMessages(codes) {
  const materials = [...new Set(codes)];
  if (materials.length === 1) {
    return [`تم تعديل سعر المادة ${materials[0]}، يرجى تعديلها على أرض الواقع.`];
  }

  const header = 'تم تعديل أسعار المواد التالية، يرجى تعديلها على أرض الواقع:';
  const messages = [];
  let text = header;
  for (const code of materials) {
    const line = `\n• ${code}`;
    if (text.length + line.length > 4096) {
      messages.push(text);
      text = header;
    }
    text += line;
  }
  messages.push(text);
  return messages;
}

async function notifyPriceChanges(company, codes) {
  if (!codes.length) return true;
  for (const text of priceMessages(codes)) {
    if (!await sendMessage(company, text)) return false;
  }
  return true;
}

module.exports = { notifyPriceChanges };
