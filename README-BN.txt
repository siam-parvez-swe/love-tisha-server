LOVE WEBSITE 3 — EMAIL ONLY (Backend)

Node.js 22+ ব্যবহার করুন। পুরোনো নিজের .env থেকে MONGODB_URI, RECEIVER_EMAIL এবং RESEND_API_KEY নতুন .env-এ বসান। ADMIN_KEY লাগবে না। আগে প্রকাশিত credentials পরিবর্তন করে নিন।

Local:
  CLIENT_URL=http://localhost:3000,http://127.0.0.1:3000
  EMAIL_PROVIDER=resend
  RESEND_API_KEY=নিজের আসল key
  EMAIL_FROM=Love Letter <onboarding@resend.dev>
  RECEIVER_EMAIL=Resend account-এর একই email
  TRUST_PROXY=0

  npm install
  npm run email:test
  npm start

email:test সরাসরি configured recipient-কে একটি test email পাঠাবে। এটি MongoDB বা frontend ব্যবহার করে না। EMAIL ACCEPTED দেখালে Gmail Inbox/Spam ও Resend Emails dashboard-এ delivery যাচাই করুন। কোনো error হলে terminal-এ কারণ দেখাবে।

Render: আলাদা backend repository-র root-এ render.yaml রাখুন। Root Directory ফাঁকা। Build npm install; Start npm start; Health /api/health। Render Environment-এ CLIENT_URL=Vercel-এর exact HTTPS origin এবং TRUST_PROXY=1; বাকি email ও DB variables বসান। .env commit করবেন না।

Email flow: DB save -> immediate provider attempt (HTTP wait up to 18s) -> provider accepted হলে 201; না হলে 202 pending/failed। চলমান server সর্বোচ্চ 6 বার retry করে; server sleep হলে পরের wake পর্যন্ত অপেক্ষা হতে পারে। Resend idempotency key 24h-র মধ্যে duplicate email risk কমায়। একই requestId পুনর্ব্যবহার করা হয়। ব্যর্থ হলে terminal-এ provider error দেখুন। Accepted মানে inbox delivery নিশ্চিত নয়।

পুরোনো failed records স্বয়ংক্রিয়ভাবে resend হয় না, যাতে আগের test message হঠাৎ পাঠানো না হয়। নতুন submissions-এর জন্য এই flow প্রযোজ্য। কোনো admin UI বা admin API নেই। Database backup আছে।
