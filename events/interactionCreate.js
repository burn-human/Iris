module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);

      if (!command) {
        console.error(`❌ No command matching ${interaction.commandName} was found.`);
        return;
      }

      // Check if user is blacklisted (no owner bypass)
      const blacklisted = await interaction.client.database.isBlacklisted(interaction.user.id);
      if (blacklisted) {
        return interaction.reply({ 
          content: `🚫 You are blacklisted from using this bot. Reason: ${blacklisted.reason}`,
          flags: 64 
        });
      }

      // Check if command is hidden (no owner bypass - hidden commands are completely inaccessible)
      if (command.hidden) {
        return interaction.reply({ 
          content: '❌ This command is not available.',
          flags: 64 
        });
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(`❌ Error executing ${interaction.commandName}:`, error);
        
        const errorMessage = { content: 'There was an error while executing this command!', flags: 64 };
        
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(errorMessage);
        } else {
          await interaction.reply(errorMessage);
        }
      }
    }
  }
};