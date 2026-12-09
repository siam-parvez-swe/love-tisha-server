// Local browser preview only. Uses no credentials, database or actual email delivery.
// Run explicitly: node scripts/preview-server.mjs (not included in production startup).
import {createApp} from '../src/app.js';import {createMemoryRepo} from '../src/repo.js';import {createWorker} from '../src/email.js';
const repo=createMemoryRepo();const worker=createWorker(repo,async()=>({provider:'mock',id:'mock'}));const app=createApp({repo,worker,env:{CLIENT_URL:'http://localhost:3000,http://127.0.0.1:3000',EMAIL_PROVIDER:'mock'}});app.listen(5000,'127.0.0.1',()=>console.log('TEST ONLY API http://127.0.0.1:5000'));worker.start();
