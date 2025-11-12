const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'profile',
    description: 'Check your economy profile',
    usage: `${prefix}profile [user]`,
    aliases: ['prof'],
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
      const profileCreated = new Date(profile.created_at);
      const now = new Date();
      
      // Fix for profile age calculation
      const timeDiff = now.getTime() - profileCreated.getTime();
      const daysSinceCreation = Math.max(0, Math.floor(timeDiff / (1000 * 60 * 60 * 24)));

      // Create and send embed
      const embed = new EmbedBuilder()
        .setColor(0x0099FF)
        .setTitle(`👤 ${targetUser.username}'s Profile`)
        .setThumbnail(targetUser.displayAvatarURL())
        .addFields(
          { name: '💰 Total Wealth', value: EconomyUtils.formatMoney(totalWealth), inline: true },
          { name: '🔥 Daily Streak', value: `${profile.daily_streak} days`, inline: true },
          { name: '📅 Profile Age', value: `${daysSinceCreation} day${daysSinceCreation === 1 ? '' : 's'}`, inline: true },
          { name: '📊 Level', value: `Level ${profile.level}`, inline: true }
        )
        .setFooter({ text: `Profile created on ${profileCreated.toLocaleDateString()}` })
        .setTimestamp();

      await message.reply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in profile command:', error);
      await message.reply('❌ There was an error checking your profile.');
    }
  }
};