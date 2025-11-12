const { ActivityType, PresenceUpdateStatus } = require("discord.js");

module.exports = {
  name: "clientReady",
  once: true,
  execute(client) {
    console.log(`✅ Logged in as ${client.user.tag}`);
    console.log(`📊 Serving ${client.guilds.cache.size} guilds`);
    console.log(`👀 Watching ${client.users.cache.size} users`);

    const activities = [
      { name: "with lightsabers", type: ActivityType.Playing },
      { name: "burn's voice", type: ActivityType.Listening },
      { name: "Encrypted's demise", type: ActivityType.Watching },
      { name: "Blackjack", type: ActivityType.Playing },
    ];

    let activityIndex = 0;

    // Function to update the bot's status
    const updateActivity = () => {
      const activity = activities[activityIndex];
      client.user.setPresence({
        activities: [activity],
        status: PresenceUpdateStatus.DoNotDisturb,
      });
      activityIndex = (activityIndex + 1) % activities.length;
    };

    // Update the activity every 30 seconds (30,000 milliseconds)
    setInterval(updateActivity, 30000);

    // Set the initial activity
    updateActivity();
  },
};
