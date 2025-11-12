const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { token } = require('./config.json');
const eventHandler = require('./handlers/eventHandler');
const commandHandler = require('./handlers/commandHandler');
const databaseHandler = require('./handlers/databaseHandler');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ]
});

// Create collections for commands
client.commands = new Collection();
client.prefixCommands = new Collection();
client.config = require('./config.json');
client.database = databaseHandler;

// Initialize handlers
eventHandler(client);
commandHandler(client);

client.login(token);