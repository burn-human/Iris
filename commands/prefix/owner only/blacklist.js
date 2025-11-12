const { EmbedBuilder } = require('discord.js');
const { prefix, ownerId } = require('../../../config.json');

module.exports = {
  data: {
    name: 'blacklist',
    description: '[Owner Only] Manage blacklisted users',
    usage: `${prefix}blacklist <add/remove/list/check> [user] [reason]`,
    hidden: true
  },
  async execute(message, args) {
    // Check if user is the bot owner
    if (message.author.id !== ownerId) {
      return message.reply('❌ This command is only available to the bot owner.');
    }

    const subcommand = args[0]?.toLowerCase();

    if (!subcommand || !['add', 'remove', 'list', 'check'].includes(subcommand)) {
      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('🛠️ Blacklist Commands')
        .setDescription('Available subcommands:')
        .addFields(
          { name: 'Add User', value: `\`${prefix}blacklist add @user [reason]\``, inline: true },
          { name: 'Remove User', value: `\`${prefix}blacklist remove <user_id>\``, inline: true },
          { name: 'List All', value: `\`${prefix}blacklist list\``, inline: true },
          { name: 'Check User', value: `\`${prefix}blacklist check @user\``, inline: true }
        )
        .setFooter({ text: 'Owner Only Command' });
      
      return message.reply({ embeds: [embed] });
    }

    if (subcommand === 'add') {
      if (args.length < 2) {
        return message.reply(`❌ Please specify a user. Usage: \`${prefix}blacklist add @user [reason]\``);
      }

      const user = message.mentions.users.first() || await message.client.users.fetch(args[1]).catch(() => null);
      if (!user) {
        return message.reply('❌ User not found.');
      }

      if (user.id === message.author.id) {
        return message.reply('❌ You cannot blacklist yourself.');
      }

      if (user.id === message.client.user.id) {
        return message.reply('❌ You cannot blacklist the bot.');
      }

      const reason = args.slice(2).join(' ') || 'No reason provided';
      
      const result = await message.client.database.addToBlacklist(
        user.id,
        user.tag,
        reason,
        message.author.id
      );

      if (result.success) {
        const embed = new EmbedBuilder()
          .setColor(0xFF0000)
          .setTitle('🚫 User Blacklisted')
          .setThumbnail(user.displayAvatarURL())
          .addFields(
            { name: 'User', value: user.tag, inline: true },
            { name: 'ID', value: user.id, inline: true },
            { name: 'Reason', value: reason, inline: false },
            { name: 'Blacklisted by', value: message.author.tag, inline: true }
          )
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        await message.reply(`❌ Error: ${result.error}`);
      }
    }

    if (subcommand === 'remove') {
      if (args.length < 2) {
        return message.reply(`❌ Please specify a user ID. Usage: \`${prefix}blacklist remove <user_id>\``);
      }

      const userId = args[1];
      
      // Remove the user from blacklist
      const result = await message.client.database.removeFromBlacklist(userId);

      if (result.success && result.affectedRows > 0) {
        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle('✅ User Removed from Blacklist')
          .setDescription(`User with ID \`${userId}\` has been removed from the blacklist.`)
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        await message.reply('❌ User not found in blacklist or error occurred.');
      }
    }

    if (subcommand === 'list') {
      const blacklistedUsers = await message.client.database.getBlacklistedUsers();
      
      if (blacklistedUsers.length === 0) {
        return message.reply('📝 No users are currently blacklisted.');
      }

      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('🚫 Blacklisted Users')
        .setDescription(`Total blacklisted: ${blacklistedUsers.length}`)
        .setTimestamp()
        .setFooter({ text: 'Owner Only • Blacklist Management' });

      const userList = blacklistedUsers.map(user => 
        `• **${user.username}** (\`${user.user_id}\`)\n  **Reason:** ${user.reason}\n  **By:** <@${user.blacklisted_by}>\n  **When:** <t:${Math.floor(new Date(user.blacklisted_at).getTime() / 1000)}:R>`
      ).join('\n\n');

      if (userList.length > 1024) {
        const chunks = userList.match(/[\s\S]{1,1024}/g) || [];
        chunks.forEach((chunk, index) => {
          embed.addFields({
            name: index === 0 ? 'Users' : 'Continued',
            value: chunk,
            inline: false
          });
        });
      } else {
        embed.addFields({
          name: 'Users',
          value: userList,
          inline: false
        });
      }

      await message.reply({ embeds: [embed] });
    }

    if (subcommand === 'check') {
      if (args.length < 2) {
        return message.reply(`❌ Please specify a user. Usage: \`${prefix}blacklist check @user\``);
      }

      const user = message.mentions.users.first() || await message.client.users.fetch(args[1]).catch(() => null);
      if (!user) {
        return message.reply('❌ User not found.');
      }

      const blacklisted = await message.client.database.isBlacklisted(user.id);
      
      const embed = new EmbedBuilder()
        .setColor(blacklisted ? 0xFF0000 : 0x00FF00)
        .setTitle('🔍 Blacklist Check')
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: 'User', value: user.tag, inline: true },
          { name: 'ID', value: user.id, inline: true },
          { name: 'Status', value: blacklisted ? '🚫 Blacklisted' : '✅ Not Blacklisted', inline: true }
        )
        .setTimestamp();

      if (blacklisted) {
        embed.addFields(
          { name: 'Reason', value: blacklisted.reason, inline: false },
          { name: 'Blacklisted by', value: `<@${blacklisted.blacklisted_by}>`, inline: true },
          { name: 'Blacklisted on', value: `<t:${Math.floor(new Date(blacklisted.blacklisted_at).getTime() / 1000)}:F>`, inline: true }
        );
      }

      await message.reply({ embeds: [embed] });
    }
  }
};