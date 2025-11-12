const { EmbedBuilder } = require('discord.js');

class EconomyUtils {
  static async ensureProfile(user, client) {
    try {
      const profile = await client.database.getUserProfile(user.id, user.tag);
      if (!profile) {
        throw new Error('Failed to create user profile');
      }
      return profile;
    } catch (error) {
      console.error('Error ensuring profile:', error);
      throw error;
    }
  }

  static formatMoney(amount) {
    return `$${amount.toLocaleString()}`;
  }

  static createProfileEmbed(user, profile) {
    return new EmbedBuilder()
      .setColor(0x00FF00)
      .setTitle(`💰 ${user.username}'s Economy Profile`)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: '💵 Wallet', value: this.formatMoney(profile.balance), inline: true },
        { name: '🏦 Bank', value: `${this.formatMoney(profile.bank_balance)} / ${this.formatMoney(profile.bank_capacity)}`, inline: true },
        { name: '📊 Level', value: `Level ${profile.level} (${profile.xp} XP)`, inline: true },
        { name: '🔥 Daily Streak', value: `${profile.daily_streak} days`, inline: true }
      )
      .setFooter({ text: `Profile created ${new Date(profile.created_at).toLocaleDateString()}` })
      .setTimestamp();
  }

  static createInventoryEmbed(user, inventory) {
    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle(`🎒 ${user.username}'s Inventory`)
      .setThumbnail(user.displayAvatarURL());

    if (Object.keys(inventory).length === 0) {
      embed.setDescription('Your inventory is empty!');
      return embed;
    }

    const inventoryList = Object.entries(inventory)
      .map(([item, quantity]) => `• **${item}** × ${quantity}`)
      .join('\n');

    embed.setDescription(inventoryList);
    return embed;
  }

  static formatInventory(inventory) {
    if (Object.keys(inventory).length === 0) {
      return 'Empty';
    }
    
    return Object.entries(inventory)
      .map(([item, quantity]) => `${item} (×${quantity})`)
      .join(', ');
  }

  static createTransactionEmbed(user, type, amount, newBalance) {
    const color = amount > 0 ? 0x00FF00 : 0xFF0000;
    const emoji = amount > 0 ? '💵' : '💰';
    
    return new EmbedBuilder()
      .setColor(color)
      .setTitle(`${emoji} Transaction Complete`)
      .setDescription(`**${user.username}** ${amount > 0 ? 'received' : 'spent'} ${this.formatMoney(Math.abs(amount))}`)
      .addFields(
        { name: 'Transaction Type', value: type, inline: true },
        { name: 'New Balance', value: this.formatMoney(newBalance), inline: true }
      )
      .setTimestamp();
  }
}

module.exports = EconomyUtils;