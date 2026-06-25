import { db } from './src/db/database.js';
import fs from 'fs';
db.run("DELETE FROM discoveries WHERE source = 'ArXiv'");
const data = db.export();
fs.writeFileSync('data/mot-monitor.db', Buffer.from(data));
console.log('ArXiv records deleted from DB');
