const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'withdraw',
    description: 'Withdraw money from your bank',
    usage: `${prefix}withdraw <amount|all>`,
    aliases: ['with'],
    hidden: false
  },
  async execute(message, args) {
    try {
      if (!args[0]) {
        return message.reply(`❌ Please specify an amount to withdraw. Usage: \`${this.data.usage}\``);
      }

      const user = message.author;
      const profile = await EconomyUtils.ensureProfile(user, message.client);

      let amount;
      if (args[0].toLowerCase() === 'all') {
        amount = profile.bank_balance;
      } else {
        amount = parseInt(args[0]);
        if (isNaN(amount) || amount <= 0) {
          return message.reply('❌ Please provide a valid positive number.');
        }
      }

      // Check if user has enough in bank
      if (amount > profile.bank_balance) {
        return message.reply(`❌ You don't have enough money in your bank! You only have ${EconomyUtils.formatMoney(profile.bank_balance)}.`);
      }

      // Transfer from bank
      const result = await message.client.database.transferFromBank(user.id, amount);

      if (result.success) {
        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle('🏦 Withdrawal Successful')
          .setDescription(`**${user.username}** withdrew ${EconomyUtils.formatMoney(amount)} from the bank`)
          .addFields(
            { name: '💰 Wallet', value: EconomyUtils.formatMoney(profile.balance + amount), inline: true },
            { name: '🏦 Bank', value: `${EconomyUtils.formatMoney(profile.bank_balance - amount)} / ${EconomyUtils.formatMoney(profile.bank_capacity)}`, inline: true },
            { name: '📊 Bank Usage', value: `${Math.round(((profile.bank_balance - amount) / profile.bank_capacity) * 100)}%`, inline: true }
          )
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        throw new Error('Failed to withdraw money');
      }

    } catch (error) {
      console.error('Error in withdraw command:', error);
      await message.reply('❌ There was an error withdrawing money.');
    }
  }
};