import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createMailer, validateEmailConfig } from '../src/email.js';
if(existsSync('.env'))process.loadEnvFile('.env');
try {
  validateEmailConfig();
  const result=await createMailer()({_id:randomUUID(),type:'feedback',name:'Website test',feelings:'This is a test email. Feedback and proposal use the same email connection.',createdAt:new Date()});
  console.log('EMAIL ACCEPTED by',result.provider,'Message ID:',result.id);
  console.log('Check Gmail Inbox / Spam and provider delivery logs.');
} catch(e){console.error('EMAIL TEST FAILED:',String(e.message).replace(/re_[A-Za-z0-9_-]+/g,'[redacted]'));process.exitCode=1;}
