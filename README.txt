Discord Smart Forwarder (Local-Ready)
=====================================

Forward messages from one or more Discord channels into a target channel. Supports:
- Attachments
- Reply context preview
- Opt-in metadata (original channel + author)

Quick Start
-----------
1) Prereqs: Node.js 18+ installed (check with `node -v`).
2) Create a bot & get token:
   - Open the Discord Developer Portal.
   - Create an application > Bot > Add Bot.
   - Enable the "Message Content Intent" under Privileged Gateway Intents.
   - Copy the bot token.
3) Invite the bot to your server with permissions:
   - View Channels, Read Messages, Send Messages, Attach Files, Embed Links.
4) Configure env:
   - Copy `.env.example` to `.env`.
   - Fill `DISCORD_TOKEN`, `SOURCE_CHANNEL_IDS` (or `SOURCE_CHANNEL_ID`), and `TARGET_CHANNEL_ID`.
   - How to get IDs: Discord Settings > Advanced > enable Developer Mode, then right-click channel > Copy ID.
5) Install deps and run:
   - `npm install`
   - `npm start`

Environment Variables
---------------------
- DISCORD_TOKEN (required): Your bot token.
- SOURCE_CHANNEL_IDS (preferred): Comma-separated source channel IDs to listen to.
- SOURCE_CHANNEL_ID (alt): Single source channel ID (used only if SOURCE_CHANNEL_IDS is empty).
- TARGET_CHANNEL_ID (required): Destination channel ID where messages are forwarded.
- IGNORE_BOTS (default: true): If true, skip messages from bots.
- FORWARD_REPLIES (default: true): If true, include a brief reply context line.
- INCLUDE_AUTHOR (default: true): If true, include the original author in the header.
- INCLUDE_CHANNEL (default: true): If true, include the original channel name in the header.

Commands
--------
- Check config without connecting: `npm run check`

Notes & Tips
------------
- To prevent loops, messages originating in the target channel are never forwarded.
- If the bot posts nothing, verify it can see both source and target channels and has Send/Attach/Embed permissions in the target channel.
- If attachments don't appear, ensure the bot has "Attach Files" permission.
- This app runs until you press Ctrl+C.

Security
--------
- Never commit your `.env` file. It is ignored by `.gitignore`.
- Treat your bot token like a password. Rotate it if exposed.
