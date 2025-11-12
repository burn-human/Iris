const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

// Job tiers based on user level
const jobTiers = {
  1: [ // Level 1-10 (Beginner jobs)
    { name: '🍽️ Dishwasher', min: 50, max: 150, emoji: '🍽️' },
    { name: '🗑️ Garbage Collector', min: 80, max: 200, emoji: '🗑️' },
    { name: '🐕 Dog Walker', min: 60, max: 180, emoji: '🐕' },
    { name: '📦 Package Sorter', min: 70, max: 190, emoji: '📦' }
  ],
  2: [ // Level 11-25 (Intermediate jobs)
    { name: '💼 Office Assistant', min: 150, max: 350, emoji: '💼' },
    { name: '🛒 Cashier', min: 120, max: 300, emoji: '🛒' },
    { name: '🚗 Delivery Driver', min: 180, max: 400, emoji: '🚗' },
    { name: '🔧 Mechanic Assistant', min: 160, max: 380, emoji: '🔧' }
  ],
  3: [ // Level 26-50 (Advanced jobs)
    { name: '👨‍💻 Software Developer', min: 300, max: 700, emoji: '👨‍💻' },
    { name: '🎨 Graphic Designer', min: 250, max: 600, emoji: '🎨' },
    { name: '📊 Data Analyst', min: 280, max: 650, emoji: '📊' },
    { name: '🏥 Nurse', min: 320, max: 680, emoji: '🏥' }
  ],
  4: [ // Level 51+ (Expert jobs)
    { name: '💼 Senior Manager', min: 500, max: 1200, emoji: '💼' },
    { name: '👨‍⚕️ Doctor', min: 600, max: 1500, emoji: '👨‍⚕️' },
    { name: '⚖️ Lawyer', min: 550, max: 1300, emoji: '⚖️' },
    { name: '🏢 CEO', min: 800, max: 2000, emoji: '🏢' }
  ]
};

// Cooldown in minutes
const WORK_COOLDOWN = 30;

module.exports = {
  data: {
    name: 'work',
    description: 'Work to earn money (30 minute cooldown)',
    usage: `${prefix}work`,
    aliases: ['job', 'labor'],
    hidden: false
  },
  async execute(message, args) {
    try {
      const user = message.author;
      const profile = await EconomyUtils.ensureProfile(user, message.client);
      
      // Check cooldown
      const cooldown = await message.client.database.getCooldown(user.id, 'work');
      
      if (cooldown.onCooldown) {
        const minutesLeft = Math.floor(cooldown.timeLeft / (1000 * 60));
        const secondsLeft = Math.floor((cooldown.timeLeft % (1000 * 60)) / 1000);
        
        const embed = new EmbedBuilder()
          .setColor(0xFFA500)
          .setTitle('⏰ Too Tired to Work')
          .setDescription(`**${user.username}**, you need to rest!`)
          .addFields(
            { name: '⏳ Time Remaining', value: `${minutesLeft}m ${secondsLeft}s`, inline: true },
            { name: '💤 Status', value: 'Taking a break', inline: true },
            { name: '📅 Next Available', value: `<t:${Math.floor(cooldown.cooldownUntil.getTime() / 1000)}:R>`, inline: true }
          )
          .setFooter({ text: 'Work cooldown: 30 minutes' })
          .setTimestamp();
          
        return message.reply({ embeds: [embed] });
      }

      // Determine job tier based on level
      let tier;
      if (profile.level >= 51) tier = 4;
      else if (profile.level >= 26) tier = 3;
      else if (profile.level >= 11) tier = 2;
      else tier = 1;

      const availableJobs = jobTiers[tier];
      const job = availableJobs[Math.floor(Math.random() * availableJobs.length)];
      
      // Calculate base earnings
      let earnings = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
      
      // Level bonus (higher levels earn slightly more)
      const levelBonus = 1 + (profile.level * 0.01); // 1% bonus per level
      earnings = Math.floor(earnings * levelBonus);
      
      // Bonus system
      let bonusMultiplier = 1;
      let bonusText = '';
      const bonusRoll = Math.random();
      
      if (bonusRoll < 0.03) { // 3% chance for 4x
        bonusMultiplier = 4;
        bonusText = '🎊 **ULTRA BONUS!** 4x earnings!';
        earnings *= 4;
      } else if (bonusRoll < 0.08) { // 5% chance for 3x
        bonusMultiplier = 3;
        bonusText = '🎊 **MEGA BONUS!** Triple earnings!';
        earnings *= 3;
      } else if (bonusRoll < 0.18) { // 10% chance for 2x
        bonusMultiplier = 2;
        bonusText = '🎉 **BONUS!** Double earnings!';
        earnings *= 2;
      }

      // Update user balance
      const balanceResult = await message.client.database.updateBalance(user.id, earnings);
      
      if (balanceResult.success) {
        // Add XP for working (scaled by earnings and tier)
        const baseXP = Math.floor(earnings / 10);
        const tierXP = tier * 5; // Extra XP for higher tiers
        const xpEarned = baseXP + tierXP;
        
        await message.client.database.updateUserLevel(user.id, xpEarned);
        
        // Set cooldown
        await message.client.database.setCooldown(user.id, 'work', WORK_COOLDOWN);
        
        // Get updated profile
        const updatedProfile = await EconomyUtils.ensureProfile(user, message.client);
        
        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle(`${job.emoji} Work Complete!`)
          .setDescription(`**${user.username}** worked as a **${job.name}**`)
          .addFields(
            { name: '💰 Earnings', value: EconomyUtils.formatMoney(earnings), inline: true },
            { name: '⭐ XP Earned', value: `${xpEarned} XP`, inline: true },
            { name: '📊 Job Tier', value: `Tier ${tier}`, inline: true },
            { name: '💵 New Balance', value: EconomyUtils.formatMoney(updatedProfile.balance), inline: true },
            { name: '📈 Level Bonus', value: `${Math.round((levelBonus - 1) * 100)}%`, inline: true },
            { name: '🎯 Bonus Multiplier', value: `${bonusMultiplier}x`, inline: true }
          )
          .addFields(
            { name: '⏰ Next Work', value: `<t:${Math.floor((Date.now() + (WORK_COOLDOWN * 60 * 1000)) / 1000)}:R>`, inline: false }
          )
          .setFooter({ text: bonusText || `Level ${profile.level} | Keep working to unlock better jobs!` })
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        throw new Error('Failed to update balance');
      }

    } catch (error) {
      console.error('Error in work command:', error);
      await message.reply('❌ There was an error processing your work.');
    }
  }
};