const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'inventory',
    description: 'Check your inventory',
    usage: `${prefix}inventory [user]`,
    aliases: ['inv', 'items'],
    hidden: false
  },
  async execute(message, args) {
    try {
      // Get target user (default to message author)
      let targetUser = message.author;
      if (args[0] && message.mentions.users.first()) {
        targetUser = message.mentions.users.first();
      }

      // Ensure profile exists and get inventory
      await EconomyUtils.ensureProfile(targetUser, message.client);
      const inventory = await message.client.database.getInventory(targetUser.id);
      
      // Create and send embed
      const embed = EconomyUtils.createInventoryEmbed(targetUser, inventory);
      await message.reply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in inventory command:', error);
      await message.reply('❌ There was an error checking your inventory.');
    }
  }
};