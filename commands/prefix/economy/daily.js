const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'daily',
    description: 'Claim your daily reward',
    usage: `${prefix}daily`,
    hidden: false
  },
  async execute(message, args) {
    try {
      const user = message.author;
      const profile = await EconomyUtils.ensureProfile(user, message.client);

      // Check if user already claimed daily today
      const now = new Date();
      const lastDaily = profile.last_daily ? new Date(profile.last_daily) : null;
      
      if (lastDaily) {
        const timeSinceLastDaily = now - lastDaily;
        const hoursSinceLastDaily = timeSinceLastDaily / (1000 * 60 * 60);
        
        // If claimed within last 24 hours, show cooldown
        if (hoursSinceLastDaily < 24) {
          const hoursLeft = Math.floor(24 - hoursSinceLastDaily);
          const minutesLeft = Math.floor((24 - hoursSinceLastDaily - hoursLeft) * 60);
          
          return message.reply(`❌ You already claimed your daily today! Come back in ${hoursLeft}h ${minutesLeft}m.`);
        }
      }

      // Calculate daily reward (base + streak bonus)
      const baseReward = 500;
      
      // Calculate streak - reset if more than 48 hours, otherwise increment
      let newStreak = 1;
      if (lastDaily) {
        const hoursSinceLastDaily = (now - lastDaily) / (1000 * 60 * 60);
        newStreak = hoursSinceLastDaily < 48 ? profile.daily_streak + 1 : 1;
      }
      
      const streakBonus = Math.min(newStreak * 50, 1000); // Max 1000 bonus
      const totalReward = baseReward + streakBonus;

      // Update balance
      const result = await message.client.database.updateBalance(user.id, totalReward);
      
      if (result.success) {
        // Update daily streak and last daily time
        await message.client.database.pool.execute(
          'UPDATE user_profiles SET daily_streak = ?, last_daily = ? WHERE user_id = ?',
          [newStreak, now, user.id]
        );

        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle('🎉 Daily Reward Claimed!')
          .setDescription(`**${user.username}** received ${EconomyUtils.formatMoney(totalReward)}!`)
          .addFields(
            { name: 'Base Reward', value: EconomyUtils.formatMoney(baseReward), inline: true },
            { name: 'Streak Bonus', value: EconomyUtils.formatMoney(streakBonus), inline: true },
            { name: 'Current Streak', value: `${newStreak} days`, inline: true },
            { name: 'Next Daily', value: `<t:${Math.floor((now.getTime() + (24 * 60 * 60 * 1000)) / 1000)}:R>`, inline: true }
          )
          .setFooter({ text: `Come back in 24 hours for your next daily!` })
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        throw new Error('Failed to update balance');
      }

    } catch (error) {
      console.error('Error in daily command:', error);
      await message.reply('❌ There was an error claiming your daily reward.');
    }
  }
};