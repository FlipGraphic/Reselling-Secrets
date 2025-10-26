'use strict';
require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Partials,
} = require('discord.js');

function parseBoolean(value, defaultValue) {
  if (value === undefined || value === null || value === '') return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "n", "off"].includes(normalized)) return false;
  return defaultValue;
}

function parseCsvIds(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function isPlaceholder(value) {
  if (!value) return false;
  const v = String(value).toUpperCase();
  return v.includes('YOUR_') || v.includes('REPLACE_') || v.includes('PASTE_');
}

function getConfigFromEnv() {
  const token = process.env.DISCORD_TOKEN || '';
  const targetChannelId = process.env.TARGET_CHANNEL_ID || '';

  const sourceChannelIdsCsv = process.env.SOURCE_CHANNEL_IDS || '';
  const sourceChannelIdSingle = process.env.SOURCE_CHANNEL_ID || '';
  const sourceChannelIds = parseCsvIds(sourceChannelIdsCsv).length
    ? parseCsvIds(sourceChannelIdsCsv)
    : parseCsvIds(sourceChannelIdSingle);

  const ignoreBots = parseBoolean(process.env.IGNORE_BOTS, true);
  const forwardReplies = parseBoolean(process.env.FORWARD_REPLIES, true);
  const includeAuthor = parseBoolean(process.env.INCLUDE_AUTHOR, true);
  const includeChannel = parseBoolean(process.env.INCLUDE_CHANNEL, true);

  return {
    token,
    targetChannelId,
    sourceChannelIds,
    ignoreBots,
    forwardReplies,
    includeAuthor,
    includeChannel,
  };
}

function validateConfig(cfg) {
  const missing = [];
  if (!cfg.token) missing.push('DISCORD_TOKEN');
  if (!cfg.targetChannelId) missing.push('TARGET_CHANNEL_ID');
  if (!cfg.sourceChannelIds || cfg.sourceChannelIds.length === 0) {
    missing.push('SOURCE_CHANNEL_IDS or SOURCE_CHANNEL_ID');
  }

  const placeholders = [];
  if (isPlaceholder(cfg.token)) placeholders.push('DISCORD_TOKEN');
  if (isPlaceholder(cfg.targetChannelId)) placeholders.push('TARGET_CHANNEL_ID');

  return {
    ok: missing.length === 0 && placeholders.length === 0,
    missing,
    placeholders,
  };
}

function printHowToFillEnv() {
  // Keep this short and actionable for terminal output
  console.log('\nConfiguration required. Create and edit .env (based on .env.example):');
  console.log('  DISCORD_TOKEN        -> Your bot token from the Discord Developer Portal');
  console.log('  SOURCE_CHANNEL_IDS   -> Comma-separated channel IDs to listen on (or SOURCE_CHANNEL_ID)');
  console.log('  TARGET_CHANNEL_ID    -> Channel ID to forward into');
  console.log('\nNotes:');
  console.log('  - Enable the "Message Content Intent" for your bot.');
  console.log('  - Invite the bot with permissions: View Channel, Read Messages, Send Messages, Attach Files, Embed Links.');
  console.log('  - How to get IDs: Discord Settings > Advanced > Developer Mode (on), then right-click channel > Copy ID.');
  console.log('\nRun:');
  console.log('  npm install');
  console.log('  npm start');
}

function printConfigSummary(cfg) {
  const maskedToken = cfg.token ? cfg.token.slice(0, 6) + '...' : '(missing)';
  console.log('--- Forwarder Config ---');
  console.log('Token:', maskedToken);
  console.log('Source Channels:', cfg.sourceChannelIds.length ? cfg.sourceChannelIds.join(', ') : '(none)');
  console.log('Target Channel:', cfg.targetChannelId || '(none)');
  console.log('Ignore Bots:', cfg.ignoreBots);
  console.log('Forward Replies:', cfg.forwardReplies);
  console.log('Include Author:', cfg.includeAuthor);
  console.log('Include Channel:', cfg.includeChannel);
  console.log('------------------------');
}

(async function main() {
  const cfg = getConfigFromEnv();
  const validation = validateConfig(cfg);

  if (process.argv.includes('--check-config')) {
    printConfigSummary(cfg);
    if (!validation.ok) {
      if (validation.missing.length) {
        console.error('Missing:', validation.missing.join(', '));
      }
      if (validation.placeholders.length) {
        console.error('Placeholders to replace:', validation.placeholders.join(', '));
      }
      printHowToFillEnv();
      process.exit(1);
    } else {
      console.log('Config looks good.');
      process.exit(0);
    }
  }

  if (!validation.ok) {
    printConfigSummary(cfg);
    if (validation.missing.length) {
      console.error('Missing:', validation.missing.join(', '));
    }
    if (validation.placeholders.length) {
      console.error('Placeholders to replace:', validation.placeholders.join(', '));
    }
    printHowToFillEnv();
    process.exit(1);
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message, Partials.User, Partials.GuildMember],
  });

  client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
    printConfigSummary(cfg);
  });

  client.on('messageCreate', async (message) => {
    try {
      if (!cfg.sourceChannelIds.includes(message.channelId)) return;
      if (cfg.ignoreBots && message.author && message.author.bot) return;
      if (message.channelId === cfg.targetChannelId) return;

      const targetChannel = await client.channels.fetch(cfg.targetChannelId).catch(() => null);
      if (!targetChannel || !targetChannel.isTextBased()) {
        console.error('Target channel not found or not text-based:', cfg.targetChannelId);
        return;
      }

      const parts = [];
      if (cfg.includeChannel) {
        const channelName = message.channel && 'name' in message.channel ? message.channel.name : message.channelId;
        parts.push(`#${channelName}`);
      }
      if (cfg.includeAuthor && message.author) {
        parts.push(message.author.tag);
      }
      const header = parts.length ? `[From ${parts.join(' | ')}]` : '';

      let replyContext = '';
      if (cfg.forwardReplies && message.reference && message.reference.messageId) {
        try {
          const ref = await message.fetchReference();
          const refAuthor = ref.author ? ref.author.tag : 'Unknown';
          const refSnippet = ref.content
            ? ref.content.replace(/\s+/g, ' ').slice(0, 160)
            : (ref.attachments.size > 0 ? '[attachment]' : '[embed/other]');
          replyContext = `Replying to ${refAuthor}: "${refSnippet}"`;
        } catch (_err) {
          replyContext = 'Replying to a message';
        }
      }

      const content = message.content ? message.content : '';
      const combined = [header, replyContext, content].filter(Boolean).join('\n');

      const files = [];
      if (message.attachments && message.attachments.size > 0) {
        for (const att of message.attachments.values()) {
          files.push({ attachment: att.url, name: att.name || 'file' });
        }
      }

      if (!combined && files.length === 0) {
        // nothing to send
        return;
      }

      await targetChannel.send({ content: combined || undefined, files: files.length ? files : undefined });
    } catch (err) {
      console.error('Failed to forward message:', err);
    }
  });

  process.on('SIGINT', () => {
    console.log('Shutting down...');
    client.destroy();
    process.exit(0);
  });

  try {
    await client.login(cfg.token);
  } catch (err) {
    console.error('Login failed:', err.message || err);
    process.exit(1);
  }
})();
