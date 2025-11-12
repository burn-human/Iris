const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'balance',
    description: 'Check your economy balance',
    usage: `${prefix}balance [user]`,
    aliases: ['bal', 'money'],
    hidden: false
  },
  async execute(message, args) {
    try {
      // Get target user (default to message author)
      let targetUser = message.author;
      if (args[0] && message.mentions.users.first()) {
        targetUser = message.mentions.users.first();
      }

      // Ensure profile exists
      const profile = await EconomyUtils.ensureProfile(targetUser, message.client);
      
      const totalWealth = profile.balance + profile.bank_balance;
      const bankUsage = (profile.bank_balance / profile.bank_capacity) * 100;

      // Create and send embed
      const embed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle(`💰 ${targetUser.username}'s Balance`)
        .setThumbnail(targetUser.displayAvatarURL())
        .addFields(
          { name: '💵 Wallet Balance', value: EconomyUtils.formatMoney(profile.balance), inline: true },
          { name: '🏦 Bank Balance', value: EconomyUtils.formatMoney(profile.bank_balance), inline: true },
          { name: '📊 Bank Capacity', value: EconomyUtils.formatMoney(profile.bank_capacity), inline: true },
          { name: '📈 Bank Usage', value: `${Math.round(bankUsage)}%`, inline: true },
          { name: '💰 Total Wealth', value: EconomyUtils.formatMoney(totalWealth), inline: true },
          { name: '🔄 Available Space', value: EconomyUtils.formatMoney(profile.bank_capacity - profile.bank_balance), inline: true }
        )
        .setFooter({ text: `Use ${prefix}deposit and ${prefix}withdraw to manage your money` })
        .setTimestamp();

      await message.reply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in balance command:', error);
      await message.reply('❌ There was an error checking your balance.');
    }
  }
};