module.exports = {
  data: {
    name: 'ping',
    description: 'Replies with Pong! (Prefix)',
    hidden: false // Public command
  },
  async execute(message, args) {
    const sent = await message.reply('Calculating ping...');
    
    const ping = sent.createdTimestamp - message.createdTimestamp;
    const apiPing = Math.round(message.client.ws.ping);
    
    await sent.edit(`🏓 Pong! \n📨 Message latency: ${ping}ms \n📡 API latency: ${apiPing}ms`);
  }
};