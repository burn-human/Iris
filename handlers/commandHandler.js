const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { clientId, guildId, token } = require('../config.json');

// Function to recursively get all JavaScript files from a directory
function getAllJSFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      // Recursively get files from subdirectory
      getAllJSFiles(filePath, fileList);
    } else if (file.endsWith('.js')) {
      fileList.push(filePath);
    }
  }
  
  return fileList;
}

module.exports = async (client) => {
  const commands = [];
  
  // Load prefix commands from all subfolders
  const prefixPath = path.join(__dirname, '../commands/prefix');
  
  // Check if prefix directory exists
  if (!fs.existsSync(prefixPath)) {
    console.log('❌ Prefix commands directory not found');
  } else {
    const prefixFiles = getAllJSFiles(prefixPath);
    
    for (const filePath of prefixFiles) {
      try {
        const command = require(filePath);
        
        if ('data' in command && 'execute' in command) {
          // Ensure hidden property exists, default to false
          if (command.data.hidden === undefined) {
            command.data.hidden = false;
          }
          
          // Get relative path for better logging
          const relativePath = path.relative(prefixPath, filePath);
          
          // Register main command name
          client.prefixCommands.set(command.data.name, command);
          console.log(`✅ Loaded prefix command: ${command.data.name} ${command.data.hidden ? '(Hidden)' : ''} [${relativePath}]`);
          
          // Register aliases if they exist (but don't mark them as main commands)
          if (command.data.aliases && Array.isArray(command.data.aliases)) {
            for (const alias of command.data.aliases) {
              client.prefixCommands.set(alias, command);
              console.log(`  ↳ Alias: ${alias}`);
            }
          }
        } else {
          console.log(`❌ Prefix command ${filePath} is missing required "data" or "execute" property`);
        }
      } catch (error) {
        console.error(`❌ Error loading prefix command ${filePath}:`, error.message);
      }
    }
  }
  
  // Load slash commands from all subfolders
  const slashPath = path.join(__dirname, '../commands/slash');
  
  // Check if slash directory exists
  if (!fs.existsSync(slashPath)) {
    console.log('❌ Slash commands directory not found');
  } else {
    const slashFiles = getAllJSFiles(slashPath);
    
    for (const filePath of slashFiles) {
      try {
        const command = require(filePath);
        
        if ('data' in command && 'execute' in command) {
          // Ensure hidden property exists, default to false
          if (command.hidden === undefined) {
            command.hidden = false;
          }
          client.commands.set(command.data.name, command);
          
          // Get relative path for better logging
          const relativePath = path.relative(slashPath, filePath);
          
          // Only register non-hidden slash commands
          if (!command.hidden) {
            commands.push(command.data.toJSON());
            console.log(`✅ Loaded slash command: ${command.data.name} [${relativePath}]`);
          } else {
            console.log(`✅ Loaded slash command: ${command.data.name} (Hidden - Not Registered) [${relativePath}]`);
          }
        } else {
          console.log(`❌ Slash command ${filePath} is missing required "data" or "execute" property`);
        }
      } catch (error) {
        console.error(`❌ Error loading slash command ${filePath}:`, error.message);
      }
    }
  }
  
  // Register slash commands
  if (commands.length > 0) {
    const rest = new REST().setToken(token);
    
    try {
      console.log(`🔄 Registering ${commands.length} slash commands...`);
      
      // For testing in a specific guild (faster updates)
      await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commands }
      );
      
      console.log('✅ Successfully registered slash commands!');
    } catch (error) {
      console.error('❌ Error registering commands:', error);
    }
  }
};