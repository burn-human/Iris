const { prefix } = require('../config.json');

module.exports = {
  name: 'messageCreate',
  async execute(message) {
    // Ignore messages from bots
    if (message.author.bot) return;

    // Check if user is blacklisted (before prefix check so they can't use any commands)
    const blacklisted = await message.client.database.isBlacklisted(message.author.id);
    if (blacklisted) {
      // Only respond if they're trying to use a command (starts with prefix)
      if (message.content.startsWith(prefix)) {
        return message.reply(`🚫 You are blacklisted from using this bot. Reason: ${blacklisted.reason}`);
      }
      return; // Ignore non-command messages from blacklisted users
    }

    // Ignore messages without prefix (after blacklist check)
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    const command = message.client.prefixCommands.get(commandName);

    if (!command) return;

    try {
      await command.execute(message, args);
    } catch (error) {
      console.error(`❌ Error executing prefix command ${commandName}:`, error);
      await message.reply('There was an error trying to execute that command!');
    }
  }
};