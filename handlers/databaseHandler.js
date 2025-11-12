const mysql = require("mysql2/promise");
const { database } = require("../config.json");

class DatabaseHandler {
  constructor() {
    this.pool = mysql.createPool({
      host: database.host,
      user: database.user,
      password: database.password,
      database: database.database,
      port: database.port,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    this.initDatabase();
  }

  async initDatabase() {
    try {
      const connection = await this.pool.getConnection();

      // Blacklist table
      await connection.execute(`
        CREATE TABLE IF NOT EXISTS blacklist (
          user_id VARCHAR(20) PRIMARY KEY,
          username VARCHAR(255) NOT NULL,
          reason TEXT,
          blacklisted_by VARCHAR(20) NOT NULL,
          blacklisted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Economy table with JSON inventory
      await connection.execute(`
        CREATE TABLE IF NOT EXISTS user_profiles (
          user_id VARCHAR(20) PRIMARY KEY,
          username VARCHAR(255) NOT NULL,
          balance BIGINT DEFAULT 1000,
          bank_balance BIGINT DEFAULT 0,
          bank_capacity BIGINT DEFAULT 5000,
          level INT DEFAULT 1,
          xp INT DEFAULT 0,
          daily_streak INT DEFAULT 0,
          last_daily TIMESTAMP NULL,
          inventory JSON DEFAULT '{}',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      // Cooldowns table
      await connection.execute(`
        CREATE TABLE IF NOT EXISTS command_cooldowns (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(20) NOT NULL,
          command_name VARCHAR(50) NOT NULL,
          cooldown_until TIMESTAMP NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY unique_user_command (user_id, command_name)
        )
      `);

      console.log("✅ Database initialized successfully");
      connection.release();
    } catch (error) {
      console.error("❌ Database initialization error:", error);
    }
  }

  // Blacklist methods
  async addToBlacklist(userId, username, reason, blacklistedBy) {
    try {
      const [result] = await this.pool.execute(
        "INSERT INTO blacklist (user_id, username, reason, blacklisted_by) VALUES (?, ?, ?, ?)",
        [userId, username, reason, blacklistedBy]
      );
      return { success: true, result };
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return { success: false, error: "User is already blacklisted" };
      }
      return { success: false, error: error.message };
    }
  }

  async removeFromBlacklist(userId) {
    try {
      const [result] = await this.pool.execute(
        "DELETE FROM blacklist WHERE user_id = ?",
        [userId]
      );
      return { success: true, affectedRows: result.affectedRows };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async isBlacklisted(userId) {
    try {
      const [rows] = await this.pool.execute(
        "SELECT * FROM blacklist WHERE user_id = ?",
        [userId]
      );
      return rows.length > 0 ? rows[0] : null;
    } catch (error) {
      console.error("Error checking blacklist:", error);
      return null;
    }
  }

  async getBlacklistedUsers() {
    try {
      const [rows] = await this.pool.execute(
        "SELECT * FROM blacklist ORDER BY blacklisted_at DESC"
      );
      return rows;
    } catch (error) {
      console.error("Error fetching blacklisted users:", error);
      return [];
    }
  }

  // Economy methods
  async getUserProfile(userId, username = 'Unknown User') {
    try {
      const [rows] = await this.pool.execute(
        'SELECT * FROM user_profiles WHERE user_id = ?',
        [userId]
      );
      
      if (rows.length > 0) {
        return rows[0];
      } else {
        // Create new profile if doesn't exist
        return await this.createUserProfile(userId, username);
      }
    } catch (error) {
      console.error('Error getting user profile:', error);
      return null;
    }
  }

  async createUserProfile(userId, username) {
    try {
      await this.pool.execute(
        'INSERT INTO user_profiles (user_id, username, inventory) VALUES (?, ?, ?)',
        [userId, username, '{}']
      );
      
      const [rows] = await this.pool.execute(
        'SELECT * FROM user_profiles WHERE user_id = ?',
        [userId]
      );
      
      console.log(`✅ Created economy profile for ${username}`);
      return rows[0];
    } catch (error) {
      console.error('Error creating user profile:', error);
      return null;
    }
  }

  async updateBalance(userId, amount) {
    try {
      const [result] = await this.pool.execute(
        'UPDATE user_profiles SET balance = balance + ? WHERE user_id = ?',
        [amount, userId]
      );
      return { success: true, affectedRows: result.affectedRows };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async transferToBank(userId, amount) {
    try {
      const [result] = await this.pool.execute(
        'UPDATE user_profiles SET balance = balance - ?, bank_balance = bank_balance + ? WHERE user_id = ? AND balance >= ?',
        [amount, amount, userId, amount]
      );
      return { success: result.affectedRows > 0, affectedRows: result.affectedRows };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async transferFromBank(userId, amount) {
    try {
      const [result] = await this.pool.execute(
        'UPDATE user_profiles SET bank_balance = bank_balance - ?, balance = balance + ? WHERE user_id = ? AND bank_balance >= ?',
        [amount, amount, userId, amount]
      );
      return { success: result.affectedRows > 0, affectedRows: result.affectedRows };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Inventory methods
  async addItem(userId, itemName, quantity = 1) {
    try {
      const profile = await this.getUserProfile(userId);
      let inventory = {};
      
      // Parse existing inventory or create empty one
      try {
        inventory = typeof profile.inventory === 'string' 
          ? JSON.parse(profile.inventory) 
          : (profile.inventory || {});
      } catch (e) {
        inventory = {};
      }
      
      // Add or update item
      if (inventory[itemName]) {
        inventory[itemName] += quantity;
      } else {
        inventory[itemName] = quantity;
      }
      
      // Update database
      const [result] = await this.pool.execute(
        'UPDATE user_profiles SET inventory = ? WHERE user_id = ?',
        [JSON.stringify(inventory), userId]
      );
      
      return { 
        success: result.affectedRows > 0, 
        newQuantity: inventory[itemName],
        affectedRows: result.affectedRows 
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async removeItem(userId, itemName, quantity = 1) {
    try {
      const profile = await this.getUserProfile(userId);
      let inventory = {};
      
      // Parse existing inventory
      try {
        inventory = typeof profile.inventory === 'string' 
          ? JSON.parse(profile.inventory) 
          : (profile.inventory || {});
      } catch (e) {
        inventory = {};
      }
      
      // Check if user has the item and enough quantity
      if (!inventory[itemName] || inventory[itemName] < quantity) {
        return { 
          success: false, 
          error: `Not enough ${itemName}. You have ${inventory[itemName] || 0}, but need ${quantity}.` 
        };
      }
      
      // Update or remove item
      if (inventory[itemName] === quantity) {
        delete inventory[itemName];
      } else {
        inventory[itemName] -= quantity;
      }
      
      // Update database
      const [result] = await this.pool.execute(
        'UPDATE user_profiles SET inventory = ? WHERE user_id = ?',
        [JSON.stringify(inventory), userId]
      );
      
      return { 
        success: result.affectedRows > 0, 
        newQuantity: inventory[itemName] || 0,
        affectedRows: result.affectedRows 
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getInventory(userId) {
    try {
      const profile = await this.getUserProfile(userId);
      
      if (!profile) return {};
      
      // Parse and return inventory
      try {
        return typeof profile.inventory === 'string' 
          ? JSON.parse(profile.inventory) 
          : (profile.inventory || {});
      } catch (e) {
        return {};
      }
    } catch (error) {
      console.error('Error getting inventory:', error);
      return {};
    }
  }

  async hasItem(userId, itemName, quantity = 1) {
    try {
      const inventory = await this.getInventory(userId);
      return inventory[itemName] >= quantity;
    } catch (error) {
      return false;
    }
  }

  async getItemQuantity(userId, itemName) {
    try {
      const inventory = await this.getInventory(userId);
      return inventory[itemName] || 0;
    } catch (error) {
      return 0;
    }
  }

  // Additional economy utility methods

 async updateUserLevel(userId, xpToAdd) {
  try {
    // Get current profile first
    const [currentRows] = await this.pool.execute(
      'SELECT xp, level FROM user_profiles WHERE user_id = ?',
      [userId]
    );
    
    if (currentRows.length === 0) return { success: false, error: 'User not found' };
    
    const currentXP = currentRows[0].xp;
    const currentLevel = currentRows[0].level;
    
    // Calculate new XP and check for level up
    let newXP = currentXP + xpToAdd;
    let newLevel = currentLevel;
    let leveledUp = false;
    let levelsGained = 0;
    
    // Check if user leveled up (scaling XP requirements)
    while (true) {
      const xpRequiredForNextLevel = this.calculateXPRequired(newLevel);
      if (newXP >= xpRequiredForNextLevel) {
        newXP -= xpRequiredForNextLevel; // Reset XP to 0 for new level
        newLevel++;
        leveledUp = true;
        levelsGained++;
      } else {
        break;
      }
    }
    
    // Update the user
    const [result] = await this.pool.execute(
      'UPDATE user_profiles SET xp = ?, level = ? WHERE user_id = ?',
      [newXP, newLevel, userId]
    );
    
    return { 
      success: true, 
      affectedRows: result.affectedRows,
      leveledUp: leveledUp,
      oldLevel: currentLevel,
      newLevel: newLevel,
      oldXP: currentXP,
      newXP: newXP,
      levelsGained: levelsGained,
      xpRequiredForNextLevel: this.calculateXPRequired(newLevel)
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Add this method to calculate XP required for each level
calculateXPRequired(level) {
  // Level 1: 200 XP, Level 2: 300 XP, Level 3: 400 XP, etc.
  // Formula: XP Required = (level + 1) * 100
  return (level + 1) * 100;
}

  // Cooldown methods
  async setCooldown(userId, commandName, cooldownMinutes) {
    try {
      const cooldownUntil = new Date(Date.now() + cooldownMinutes * 60 * 1000);
      
      const [result] = await this.pool.execute(
        `INSERT INTO command_cooldowns (user_id, command_name, cooldown_until) 
         VALUES (?, ?, ?) 
         ON DUPLICATE KEY UPDATE cooldown_until = ?`,
        [userId, commandName, cooldownUntil, cooldownUntil]
      );
      
      return { success: true, result };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getCooldown(userId, commandName) {
    try {
      const [rows] = await this.pool.execute(
        'SELECT cooldown_until FROM command_cooldowns WHERE user_id = ? AND command_name = ?',
        [userId, commandName]
      );
      
      if (rows.length > 0) {
        const cooldownUntil = new Date(rows[0].cooldown_until);
        const now = new Date();
        
        if (cooldownUntil > now) {
          return {
            onCooldown: true,
            timeLeft: cooldownUntil.getTime() - now.getTime(),
            cooldownUntil: cooldownUntil
          };
        } else {
          // Cooldown expired, clean it up
          await this.clearCooldown(userId, commandName);
        }
      }
      
      return { onCooldown: false, timeLeft: 0, cooldownUntil: null };
    } catch (error) {
      console.error('Error getting cooldown:', error);
      return { onCooldown: false, timeLeft: 0, cooldownUntil: null };
    }
  }

  async clearCooldown(userId, commandName) {
    try {
      const [result] = await this.pool.execute(
        'DELETE FROM command_cooldowns WHERE user_id = ? AND command_name = ?',
        [userId, commandName]
      );
      return { success: true, affectedRows: result.affectedRows };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getAllUserCooldowns(userId) {
    try {
      const [rows] = await this.pool.execute(
        'SELECT command_name, cooldown_until FROM command_cooldowns WHERE user_id = ?',
        [userId]
      );
      
      const cooldowns = {};
      const now = new Date();
      
      for (const row of rows) {
        const cooldownUntil = new Date(row.cooldown_until);
        if (cooldownUntil > now) {
          cooldowns[row.command_name] = {
            timeLeft: cooldownUntil.getTime() - now.getTime(),
            cooldownUntil: cooldownUntil
          };
        } else {
          // Clean up expired cooldowns
          await this.clearCooldown(userId, row.command_name);
        }
      }
      
      return cooldowns;
    } catch (error) {
      console.error('Error getting user cooldowns:', error);
      return {};
    }
  }

  // Clean up expired cooldowns (can be run periodically)
  async cleanupExpiredCooldowns() {
    try {
      const [result] = await this.pool.execute(
        'DELETE FROM command_cooldowns WHERE cooldown_until < NOW()'
      );
      console.log(`🧹 Cleaned up ${result.affectedRows} expired cooldowns`);
      return { success: true, cleanedCount: result.affectedRows };
    } catch (error) {
      console.error('Error cleaning up cooldowns:', error);
      return { success: false, error: error.message };
    }
  }
}



module.exports = new DatabaseHandler();