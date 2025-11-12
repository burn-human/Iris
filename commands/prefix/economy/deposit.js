const { EmbedBuilder } = require('discord.js');
const { prefix } = require('../../../config.json');
const EconomyUtils = require('../../../utils/economyUtils');

module.exports = {
  data: {
    name: 'deposit',
    description: 'Deposit money into your bank',
    usage: `${prefix}deposit <amount|all>`,
    aliases: ['dep'],
    hidden: false
  },
  async execute(message, args) {
    try {
      if (!args[0]) {
        return message.reply(`❌ Please specify an amount to deposit. Usage: \`${this.data.usage}\``);
      }

      const user = message.author;
      const profile = await EconomyUtils.ensureProfile(user, message.client);

      let amount;
      if (args[0].toLowerCase() === 'all') {
        amount = profile.balance;
      } else {
        amount = parseInt(args[0]);
        if (isNaN(amount) || amount <= 0) {
          return message.reply('❌ Please provide a valid positive number.');
        }
      }

      // Check if user has enough money
      if (amount > profile.balance) {
        return message.reply(`❌ You don't have enough money! You only have ${EconomyUtils.formatMoney(profile.balance)} in your wallet.`);
      }

      // Check bank capacity
      const newBankTotal = profile.bank_balance + amount;
      if (newBankTotal > profile.bank_capacity) {
        return message.reply(`❌ Your bank can't hold that much! Capacity: ${EconomyUtils.formatMoney(profile.bank_capacity)}\nCurrent: ${EconomyUtils.formatMoney(profile.bank_balance)}`);
      }

      // Transfer to bank
      const result = await message.client.database.transferToBank(user.id, amount);

      if (result.success) {
        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle('🏦 Deposit Successful')
          .setDescription(`**${user.username}** deposited ${EconomyUtils.formatMoney(amount)} into the bank`)
          .addFields(
            { name: '💰 Wallet', value: EconomyUtils.formatMoney(profile.balance - amount), inline: true },
            { name: '🏦 Bank', value: `${EconomyUtils.formatMoney(newBankTotal)} / ${EconomyUtils.formatMoney(profile.bank_capacity)}`, inline: true },
            { name: '📊 Bank Usage', value: `${Math.round((newBankTotal / profile.bank_capacity) * 100)}%`, inline: true }
          )
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        throw new Error('Failed to deposit money');
      }

    } catch (error) {
      console.error('Error in deposit command:', error);
      await message.reply('❌ There was an error depositing money.');
    }
  }
};