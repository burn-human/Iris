const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Replies with Pong!'),
  
  async execute(interaction) {
    // Send initial response
    await interaction.reply({ 
      content: '🏓 Calculating ping...', 
    });
    
    // Calculate ping
    const ping = Date.now() - interaction.createdTimestamp;
    const apiPing = Math.round(interaction.client.ws.ping);
    
    // Determine color based on ping (green for good, yellow for medium, red for high)
    let color;
    if (ping < 100) color = 0x00FF00; // Green
    else if (ping < 200) color = 0xFFFF00; // Yellow
    else color = 0xFF0000; // Red
    
    // Create embed
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle('🏓 Pong!')
      .setThumbnail(interaction.client.user.displayAvatarURL())
      .addFields(
        {
          name: '⚡ Message Latency',
          value: `\`${ping}ms\``,
          inline: true
        },
        {
          name: '🌐 API Latency',
          value: `\`${apiPing}ms\``,
          inline: true
        },
        {
          name: '📊 Status',
          value: ping < 100 ? '✅ Excellent' : ping < 200 ? '⚠️ Good' : '🔴 Slow',
          inline: true
        }
      )
      .setTimestamp()
      .setFooter({
        text: `Ping checked by ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL()
      });
    
    // Edit the original response with the embed
    await interaction.editReply({ 
      content: null,
      embeds: [embed] 
    });
  }
};