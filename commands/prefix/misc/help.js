const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { prefix, ownerId } = require('../../../config.json');

module.exports = {
  data: {
    name: 'help',
    description: 'Shows all available commands',
    aliases: ['commands', 'h'],
    hidden: false
  },
  async execute(message, args) {
    const commands = message.client.prefixCommands;
    const isOwner = message.author.id === ownerId;
    
    // If user wants help for a specific command
    if (args[0] && !args[0].match(/^\d+$/)) { // Don't treat numbers as command names
      const commandName = args[0].toLowerCase();
      const command = commands.get(commandName);
      
      if (!command) {
        return message.reply(`Command \`${commandName}\` not found. Use \`${prefix}help\` to see all commands.`);
      }
      
      // Hide hidden commands from non-owners
      if (command.data.hidden && !isOwner) {
        return message.reply(`Command \`${commandName}\` not found. Use \`${prefix}help\` to see all commands.`);
      }
      
      // Show aliases in the command-specific help
      const aliasesText = command.data.aliases && command.data.aliases.length > 0 
        ? `\n**Aliases:** ${command.data.aliases.map(a => `\`${a}\``).join(', ')}`
        : '';
      
      const embed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle(`Command: ${command.data.name}`)
        .setDescription(command.data.description + aliasesText)
        .addFields(
          {
            name: 'Usage',
            value: command.data.usage || `\`${prefix}${command.data.name}\``,
            inline: true
          }
        )
        .setTimestamp();
      
      return message.reply({ embeds: [embed] });
    }
    
    // Get main commands (not aliases) and filter by visibility
    const mainCommands = [];
    for (const [name, command] of commands) {
      if (name === command.data.name) {
        if (!command.data.hidden || (command.data.hidden && isOwner)) {
          mainCommands.push(command);
        }
      }
    }
    
    // Sort commands alphabetically
    mainCommands.sort((a, b) => a.data.name.localeCompare(b.data.name));
    
    // Pagination
    const page = args[0] ? parseInt(args[0]) : 1;
    const commandsPerPage = 8;
    const totalPages = Math.ceil(mainCommands.length / commandsPerPage);
    const startIndex = (page - 1) * commandsPerPage;
    const endIndex = startIndex + commandsPerPage;
    const pageCommands = mainCommands.slice(startIndex, endIndex);
    
    if (page < 1 || page > totalPages) {
      return message.reply(`❌ Invalid page number. There are only ${totalPages} pages.`);
    }
    
    // Create command list for current page
    const commandList = pageCommands
      .map(command => `• **${command.data.name}** - ${command.data.description}`)
      .join('\n');
    
    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle('🤖 Bot Commands')
      .setDescription(`Use \`${prefix}help <command>\` for more info on a specific command.`)
      .addFields(
        {
          name: `Commands (Page ${page}/${totalPages})`,
          value: commandList || 'No commands available',
          inline: false
        }
      )
      .setFooter({ 
        text: `Total commands: ${mainCommands.length} • Requested by ${message.author.username}`,
        iconURL: message.author.displayAvatarURL() 
      })
      .setTimestamp();
    
    // Create buttons for navigation if there are multiple pages
    const buttons = [];
    if (totalPages > 1) {
      const row = new ActionRowBuilder();
      
      // Previous button
      if (page > 1) {
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`help_prev_${page - 1}_${message.author.id}`)
            .setLabel('Previous')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('⬅️')
        );
      }
      
      // Next button
      if (page < totalPages) {
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`help_next_${page + 1}_${message.author.id}`)
            .setLabel('Next')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('➡️')
        );
      }
      
      buttons.push(row);
    }
    
    const reply = await message.reply({ 
      embeds: [embed],
      components: buttons
    });
    
    // Button interaction collector (only if there are buttons)
    if (buttons.length > 0) {
      const collector = reply.createMessageComponentCollector({
        time: 60000 // 1 minute
      });
      
      collector.on('collect', async (interaction) => {
        if (interaction.user.id !== message.author.id) {
          return interaction.reply({ 
            content: '❌ These buttons are not for you!',
            ephemeral: true 
          });
        }
        
        if (interaction.customId.startsWith('help_prev_') || interaction.customId.startsWith('help_next_')) {
          const newPage = parseInt(interaction.customId.split('_')[2]);
          
          // Update the embed for the new page
          const newStartIndex = (newPage - 1) * commandsPerPage;
          const newEndIndex = newStartIndex + commandsPerPage;
          const newPageCommands = mainCommands.slice(newStartIndex, newEndIndex);
          
          const newCommandList = newPageCommands
            .map(command => `• **${command.data.name}** - ${command.data.description}`)
            .join('\n');
          
          const newEmbed = EmbedBuilder.from(embed)
            .setFields(
              {
                name: `Commands (Page ${newPage}/${totalPages})`,
                value: newCommandList,
                inline: false
              }
            );
          
          // Update buttons for new page
          const newButtons = [];
          if (totalPages > 1) {
            const newRow = new ActionRowBuilder();
            
            if (newPage > 1) {
              newRow.addComponents(
                new ButtonBuilder()
                  .setCustomId(`help_prev_${newPage - 1}_${message.author.id}`)
                  .setLabel('Previous')
                  .setStyle(ButtonStyle.Primary)
                  .setEmoji('⬅️')
              );
            }
            
            if (newPage < totalPages) {
              newRow.addComponents(
                new ButtonBuilder()
                  .setCustomId(`help_next_${newPage + 1}_${message.author.id}`)
                  .setLabel('Next')
                  .setStyle(ButtonStyle.Primary)
                  .setEmoji('➡️')
              );
            }
            
            newButtons.push(newRow);
          }
          
          await interaction.update({ 
            embeds: [newEmbed],
            components: newButtons
          });
        }
      });
      
      collector.on('end', () => {
        // Disable buttons when collector ends
        if (reply.editable) {
          const disabledRow = new ActionRowBuilder();
          
          if (page > 1) {
            disabledRow.addComponents(
              new ButtonBuilder()
                .setCustomId('help_prev_disabled')
                .setLabel('Previous')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('⬅️')
                .setDisabled(true)
            );
          }
          
          if (page < totalPages) {
            disabledRow.addComponents(
              new ButtonBuilder()
                .setCustomId('help_next_disabled')
                .setLabel('Next')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('➡️')
                .setDisabled(true)
            );
          }
          
          reply.edit({ components: disabledRow.components.length > 0 ? [disabledRow] : [] }).catch(() => {});
        }
      });
    }
  }
};