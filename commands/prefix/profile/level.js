const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'level',
    description: 'Check your level and XP progress',
    usage: `${prefix}level [user]`,
    aliases: ['lvl', 'xp'],
    hidden: false
  },
  async execute(message, args) {
    try {
      // Get target user (default to message author)
      let targetUser = message.author;
      if (args[0] && message.mentions.users.first()) {
        targetUser = message.mentions.users.first();
      }

      const profile = await EconomyUtils.ensureProfile(targetUser, message.client);
      
      // Calculate XP required for next level using the same formula
      const xpRequired = (profile.level + 1) * 100;
      const xpNeeded = xpRequired - profile.xp;
      const progressPercentage = Math.round((profile.xp / xpRequired) * 100);
      
      // Create progress bar
      const progressBar = this.createProgressBar(progressPercentage, 10);

      const embed = new EmbedBuilder()
        .setColor(0x9B59B6)
        .setTitle(`📊 ${targetUser.username}'s Level`)
        .setThumbnail(targetUser.displayAvatarURL())
        .addFields(
          { name: '🎯 Level', value: `Level ${profile.level}`, inline: true },
          { name: '⭐ Current XP', value: `${profile.xp} / ${xpRequired} XP`, inline: true },
          { name: '📈 Progress', value: `${progressPercentage}%`, inline: true },
          { name: '📊 Progress Bar', value: progressBar, inline: false },
          { name: '🎯 XP Needed', value: `${xpNeeded} XP to Level ${profile.level + 1}`, inline: false }
        )
        .setFooter({ text: `XP required increases each level` })
        .setTimestamp();

      await message.reply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in level command:', error);
      await message.reply('❌ There was an error checking your level.');
    }
  },

  createProgressBar(percentage, width = 10) {
    const safePercentage = Math.min(100, Math.max(0, percentage));
    const filledBlocks = Math.round(width * (safePercentage / 100));
    const emptyBlocks = width - filledBlocks;
    return `[${'█'.repeat(filledBlocks)}${'░'.repeat(emptyBlocks)}] ${safePercentage}%`;
  }
};